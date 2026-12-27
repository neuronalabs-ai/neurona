//! Arbrain de escritorio (22 oct 2026): desde la primera vez, una app tan simple como las de escritorio de Claude o
//! Codex. Una ventana nativa con el Arbrain del modo servidor dentro:
//!
//!   1. Si `npm run servidor` ya corre (su control local responde), pide un pase y abre la web con sesión.
//!   2. Si no, lo enciende desde `~/Arbrain` (el mismo `arbrain/scripts/servidor.mjs`, el mismo daemon) y enseña el
//!      progreso mientras instala o compila. Cerrar la ventana no lo apaga: Levy y los recordatorios siguen vivos.
//!   3. Si el servidor se va (por ejemplo, porque una actualización lo reinicia), espera a que vuelva o lo
//!      vuelve a encender, y entra de nuevo.
//!
//! No es la app Tauri 0.1.x (`src-tauri/`): aquí no hay IPC de Tauri ni secretos; la web es la misma del navegador
//! (edición cliente en modo servidor) y no nota la diferencia. Empaquetar: `empaquetar.mjs`; instalar:
//! `arbrain/scripts/escritorio.mjs`.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod servidor;
mod ventana;

use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{mpsc, Arc};
use std::thread::sleep;
use std::time::{Duration, Instant};
use tao::dpi::{LogicalPosition, LogicalSize};
use tao::event::{Event, StartCause, WindowEvent};
use tao::event_loop::{ControlFlow, EventLoopBuilder, EventLoopProxy};
use tao::window::WindowBuilder;
use wry::{NewWindowResponse, PermissionKind, PermissionResponse, WebContext, WebViewBuilder};

enum Ev {
    Estado(String, String),
    Apagado(String, String),
    Fallo(String, String, String),
    Abrir(String),
    #[allow(dead_code)] // solo hay menú en macOS
    Menu(String),
    /// Cambió el idioma de Ajustes (la web recarga; el menú nativo se rehace en el idioma nuevo).
    #[allow(dead_code)]
    Idioma(&'static str),
}

const CARGANDO: &str = include_str!("cargando.html");
const LOGO_PNG_B64: &str = include_str!("../iconos/logo.png.b64");
/// Lo que dice la pantalla de carga, en el idioma de la persona (26.12.17: en una casa en inglés salía en español).
/// El aviso de abajo es la última línea del servidor, que ya la escribe en su idioma (`servidor/idioma.mjs`).
struct Carga {
    actualizando: &'static str,
    encendiendo: &'static str,
    preparando: &'static str,
    no_encuentro: &'static str,
    no_encuentro_detalle: &'static str,
    falta_node: &'static str,
    falta_node_detalle: &'static str,
    no_pude: &'static str,
    no_pudo: &'static str,
    no_pudo_detalle: &'static str,
    tarda: &'static str,
    tarda_detalle: &'static str,
    responde_sin_entrar: &'static str,
    apagada: &'static str,
    apagada_detalle: &'static str,
    reintentar: &'static str,
    registro: &'static str,
    encender: &'static str,
}

fn carga(idioma: &str) -> Carga {
    if idioma == "en" {
        Carga {
            actualizando: "Finishing the update…",
            encendiendo: "Starting your Neurona…",
            preparando: "Getting ready…",
            no_encuentro: "I can't find your Neurona",
            no_encuentro_detalle: "I looked in {}. If you haven't installed it yet, open Claude Code and paste: «Install Neurona following https://github.com/neuronalabs-ai/neurona/blob/main/INSTALAR.md».",
            falta_node: "Node is missing on this computer",
            falta_node_detalle: "Neurona needs Node 22 or newer. Open Claude Code in your Neurona folder and say: «install Node 22 for Neurona».",
            no_pude: "I couldn't start Neurona",
            no_pudo: "Neurona couldn't start",
            no_pudo_detalle: "The server stopped ({}). Below, its latest messages. If you're not sure what to do, open Claude Code in your Neurona folder and say «Neurona won't start, check the log».",
            tarda: "Neurona is taking too long to start",
            tarda_detalle: "It keeps working in the background. Try again in a few minutes, or open Claude Code in your Neurona folder and say «Neurona won't start, check the log».",
            responde_sin_entrar: "Almost there: your Neurona is finishing starting up.",
            apagada: "Your Neurona is off",
            apagada_detalle: "If it's updating, it comes back on its own as soon as it finishes.",
            reintentar: "Try again",
            registro: "Show the full log",
            encender: "Start now",
        }
    } else {
        Carga {
            actualizando: "Terminando de actualizar…",
            encendiendo: "Encendiendo tu Neurona…",
            preparando: "Preparando…",
            no_encuentro: "No encuentro tu Neurona",
            no_encuentro_detalle: "Lo busqué en {}. Si todavía no lo instalas, abre Claude Code y pega: «Instala Neurona siguiendo https://github.com/neuronalabs-ai/neurona/blob/main/INSTALAR.md».",
            falta_node: "Falta Node en esta computadora",
            falta_node_detalle: "Neurona necesita Node 22 o más nuevo. Abre Claude Code en tu carpeta de Neurona y dile: «instala Node 22 para Neurona».",
            no_pude: "No pude encender Neurona",
            no_pudo: "Neurona no pudo encenderse",
            no_pudo_detalle: "El servidor se detuvo ({}). Abajo, sus últimos avisos. Si no sabes qué hacer, abre Claude Code en tu carpeta de Neurona y dile «Neurona no enciende, revisa el registro».",
            tarda: "Neurona tarda demasiado en encender",
            tarda_detalle: "Sigue trabajando en segundo plano. Reintenta en unos minutos o abre Claude Code en tu carpeta de Neurona y dile «Neurona no enciende, revisa el registro».",
            responde_sin_entrar: "Ya casi: tu Neurona está terminando de encender.",
            apagada: "Tu Neurona está apagada",
            apagada_detalle: "Si se está actualizando, vuelve solo en cuanto termine.",
            reintentar: "Reintentar",
            registro: "Ver el registro completo",
            encender: "Encender ahora",
        }
    }
}

impl Carga {
    /// El título de siempre o, si la ventana vuelve de una actualización, «Terminando de actualizar…».
    fn titulo(&self, actualizando: bool, normal: &'static str) -> &'static str {
        if actualizando { self.actualizando } else { normal }
    }
}

/// La Carga del idioma de Ajustes en este momento (se lee en cada pantalla: cambiarlo se nota sin reiniciar).
fn carga_actual() -> Carga {
    carga(servidor::idioma(&servidor::Config::cargar()))
}

/// Los rótulos de los botones de la pantalla de carga, como llamada de JavaScript (va antes de estado/espera/fallo, con coma).
fn botones_js(c: &Carga) -> String {
    format!("botones({},{},{}),", js(c.reintentar), js(c.registro), js(c.encender))
}
const PLAZO_ARRANQUE: Duration = Duration::from_secs(40 * 60);

fn js(s: &str) -> String {
    serde_json::to_string(s).unwrap_or_else(|_| "\"\"".into())
}

fn pagina(inicial: &str) -> String {
    CARGANDO.replace("@LOGO@", LOGO_PNG_B64.trim()).replace("/*INICIAL*/", inicial)
}

type Fallo = (String, String, String);

fn fallo(titulo: &str, detalle: impl Into<String>, registro: impl Into<String>) -> Fallo {
    (titulo.to_string(), detalle.into(), registro.into())
}

/// Entra a un Arbrain que ya corre o lo enciende y espera a que responda. Devuelve la URL con pase.
fn conectar(proxy: &EventLoopProxy<Ev>) -> Result<String, Fallo> {
    let cfg = servidor::Config::cargar();
    if let Some(url) = servidor::pase(&cfg) {
        return Ok(url);
    }
    let c = carga(servidor::idioma(&cfg));
    let encendiendo = c.titulo(servidor::actualizando(), c.encendiendo);
    if !cfg.servidor_mjs().is_file() {
        return Err(fallo(c.no_encuentro, c.no_encuentro_detalle.replace("{}", &cfg.repo.display().to_string()), ""));
    }
    let path = servidor::path_completo(&cfg);
    let Some(node) = servidor::encontrar_node(&cfg, &path) else {
        return Err(fallo(c.falta_node, c.falta_node_detalle, ""));
    };
    // Otro arranque en curso (por ejemplo «actualizar» lo reinició): se espera a ese en vez de encender otro.
    let inicio = Instant::now();
    let mut motivo = Motivo::nuevo(c.responde_sin_entrar);
    while servidor::otro_arrancando(&cfg) && inicio.elapsed() < PLAZO_ARRANQUE {
        let aviso = servidor::ultimo_aviso(&cfg.datos.join("logs").join("servidor.log")).unwrap_or_default();
        let _ = proxy.send_event(Ev::Estado(encendiendo.into(), motivo.detalle(aviso)));
        sleep(Duration::from_secs(2));
        match servidor::pase_o_motivo(&cfg) {
            Ok(url) => return Ok(url),
            Err(m) => motivo.anotar(&cfg, "esperando otro arranque", m),
        }
    }
    let _ = proxy.send_event(Ev::Estado(encendiendo.into(), c.preparando.into()));
    let log = cfg.log();
    let mut hijo = servidor::arrancar(&cfg, &node, &path).map_err(|e| fallo(c.no_pude, e.to_string(), ""))?;
    let inicio = Instant::now();
    let mut ultima = String::new();
    let mut motivo = Motivo::nuevo(c.responde_sin_entrar);
    loop {
        sleep(Duration::from_millis(800));
        match servidor::pase_o_motivo(&cfg) {
            Ok(url) => return Ok(url),
            Err(m) => motivo.anotar(&cfg, "encendiendo", m),
        }
        if let Ok(Some(salida)) = hijo.try_wait() {
            // Otro arranque (la terminal, el arranque automático) pudo ganarle: ese también sirve.
            if let Some(url) = servidor::pase(&cfg) {
                return Ok(url);
            }
            return Err(fallo(c.no_pudo, c.no_pudo_detalle.replace("{}", &salida.to_string()), servidor::ultimos_avisos(&log, 12).join("\n")));
        }
        if inicio.elapsed() > PLAZO_ARRANQUE {
            return Err(fallo(c.tarda, c.tarda_detalle, servidor::ultimos_avisos(&log, 12).join("\n")));
        }
        let linea = motivo.detalle(servidor::ultimo_aviso(&log).unwrap_or_else(|| c.preparando.into()));
        if linea != ultima {
            let _ = proxy.send_event(Ev::Estado(encendiendo.into(), linea.clone()));
            ultima = linea;
        }
    }
}

/// Por qué todavía no se puede entrar (soporte 29 oct 2026: «Encendiendo tu Arbrain…» más de 2 minutos sin decir nada).
/// Cada 30 s anota el motivo en escritorio.log; pasado un minuto con el control del servidor ya vivo, la pantalla
/// dice que ya casi (26.12.22: sin el motivo técnico, que queda en el registro).
struct Motivo {
    inicio: Instant,
    anotado: Option<Instant>,
    ultimo: Option<String>,
    /// «Ya casi: tu Neurona está terminando de encender.» en su idioma.
    frase: &'static str,
}

impl Motivo {
    fn nuevo(frase: &'static str) -> Motivo {
        Motivo { inicio: Instant::now(), anotado: None, ultimo: None, frase }
    }

    fn anotar(&mut self, cfg: &servidor::Config, etapa: &str, m: String) {
        if self.anotado.map(|t| t.elapsed() >= Duration::from_secs(30)).unwrap_or(true) {
            servidor::anotar(cfg, &format!("{etapa} ({} s): no puedo entrar todavía: {m}", self.inicio.elapsed().as_secs()));
            self.anotado = Some(Instant::now());
        }
        self.ultimo = Some(m);
    }

    /// El aviso del servidor y, si ya pasó un minuto y el control contesta pero algo más falla, el motivo.
    fn detalle(&self, aviso: String) -> String {
        match &self.ultimo {
            Some(m) if self.inicio.elapsed() > Duration::from_secs(60) && !m.starts_with("no hay servidor.json") && !m.starts_with("el control (") => {
                format!("{aviso}\n{}", self.frase)
            }
            _ => aviso,
        }
    }
}

/// Con la web abierta: si el servidor deja de responder 3 veces seguidas, avisa y espera a que vuelva. No lo
/// enciende por su cuenta: «actualizar» lo apaga, integra el código nuevo y lo vuelve a encender; encenderlo a media
/// actualización arrancaría el código viejo. La persona puede pulsar «Encender ahora».
fn vigilar(proxy: &EventLoopProxy<Ev>, reintentar: &mpsc::Receiver<()>) {
    let mut fallos = 0;
    loop {
        sleep(Duration::from_secs(4));
        let cfg = servidor::Config::cargar();
        if servidor::vivo(&cfg).is_some() {
            fallos = 0;
            continue;
        }
        fallos += 1;
        if fallos < 3 {
            continue;
        }
        let c = carga(servidor::idioma(&cfg));
        let _ = proxy.send_event(Ev::Apagado(c.titulo(servidor::actualizando(), c.apagada).into(), c.apagada_detalle.into()));
        while reintentar.try_recv().is_ok() {}
        loop {
            match reintentar.recv_timeout(Duration::from_secs(2)) {
                Ok(()) => return,
                Err(mpsc::RecvTimeoutError::Disconnected) => return,
                Err(mpsc::RecvTimeoutError::Timeout) => {}
            }
            if servidor::vivo(&cfg).is_some() || servidor::otro_arrancando(&cfg) {
                return;
            }
        }
    }
}

fn vigia(proxy: EventLoopProxy<Ev>, reintentar: mpsc::Receiver<()>) {
    loop {
        match conectar(&proxy) {
            Ok(url) => {
                let _ = proxy.send_event(Ev::Abrir(url));
                vigilar(&proxy, &reintentar);
            }
            Err((titulo, detalle, registro)) => {
                while reintentar.try_recv().is_ok() {}
                let _ = proxy.send_event(Ev::Fallo(titulo, detalle, registro));
                if reintentar.recv().is_err() {
                    return;
                }
                let _ = proxy.send_event(Ev::Estado(carga_actual().encendiendo.into(), String::new()));
            }
        }
    }
}

/// Avisa cuando cambia el idioma de Ajustes (cada 2 s; leer un archivo chico). Solo importa al menú de macOS.
fn vigia_idioma(proxy: EventLoopProxy<Ev>, mut actual: &'static str) {
    if !cfg!(target_os = "macos") {
        return;
    }
    loop {
        sleep(Duration::from_secs(2));
        let nuevo = servidor::idioma(&servidor::Config::cargar());
        if nuevo != actual {
            actual = nuevo;
            if proxy.send_event(Ev::Idioma(nuevo)).is_err() {
                return;
            }
        }
    }
}

/// Carpeta del perfil del navegador interno (cookies de la sesión). macOS la decide WebKit por el bundle id.
fn dir_perfil() -> Option<std::path::PathBuf> {
    if cfg!(target_os = "macos") {
        return None;
    }
    let base = if cfg!(windows) {
        std::env::var_os("LOCALAPPDATA").map(std::path::PathBuf::from).unwrap_or_else(|| servidor::home().join("AppData").join("Local"))
    } else {
        std::env::var_os("XDG_DATA_HOME").map(std::path::PathBuf::from).unwrap_or_else(|| servidor::home().join(".local").join("share"))
    };
    Some(base.join("ai.arbrain.escritorio"))
}

fn main() {
    let event_loop = EventLoopBuilder::<Ev>::with_user_event().build();
    let proxy = event_loop.create_proxy();
    // Menú en el idioma de Ajustes (hallazgo 18): se lee al abrir y se vigila; si cambia, se rehace sin reiniciar.
    let idioma_inicial = servidor::idioma(&servidor::Config::cargar());
    #[cfg(target_os = "macos")]
    let mut menu = menu::crear(proxy.clone(), idioma_inicial);

    // Al área útil del monitor (sin la barra de tareas): en 1280×720 la ventana fija de 1360×880 dejaba el botón de la
    // bienvenida fuera de la pantalla (ventana.rs).
    let m = ventana::medidas(ventana::area_util(&event_loop));
    let constructor = WindowBuilder::new()
        .with_title("Neurona")
        .with_inner_size(LogicalSize::new(m.ancho, m.alto))
        .with_min_inner_size(LogicalSize::new(m.min_ancho, m.min_alto));
    let constructor = match m.posicion {
        Some((x, y)) => constructor.with_position(LogicalPosition::new(x, y)),
        None => constructor,
    };
    // Windows: ícono chico (barra de título) y grande (barra de tareas) desde el recurso del .exe, antes de crear la
    // ventana; sin el grande, la barra de tareas pinta uno genérico.
    #[cfg(windows)]
    let constructor = {
        use tao::platform::windows::{IconExtWindows, WindowBuilderExtWindows};
        let chico = tao::window::Icon::from_resource(1, None).ok();
        let grande = tao::window::Icon::from_resource(1, Some(tao::dpi::PhysicalSize::new(256, 256))).ok();
        constructor.with_window_icon(chico).with_taskbar_icon(grande)
    };
    let window = constructor.build(&event_loop).expect("no pude crear la ventana");

    let en_web = Arc::new(AtomicBool::new(false));
    let (tx_reintentar, rx_reintentar) = mpsc::channel::<()>();
    let mut contexto = WebContext::new(dir_perfil());
    let builder = WebViewBuilder::new_with_web_context(&mut contexto)
        .with_html(pagina(&{
            let c = carga(idioma_inicial);
            format!("({}estado({},''))", botones_js(&c), js(c.encendiendo))
        }))
        .with_background_color((5, 5, 8, 255))
        .with_devtools(cfg!(debug_assertions) || std::env::var_os("ARBRAIN_DEVTOOLS").is_some())
        .with_clipboard(true)
        .with_ipc_handler({
            let en_web = en_web.clone();
            move |req: wry::http::Request<String>| {
                // Solo la pantalla de carga habla con la app; la web de Arbrain no tiene nada que pedirle.
                if en_web.load(Ordering::SeqCst) {
                    return;
                }
                match req.body().as_str() {
                    "reintentar" => {
                        let _ = tx_reintentar.send(());
                    }
                    "registro" => servidor::mostrar_archivo(&servidor::Config::cargar().log()),
                    _ => {}
                }
            }
        })
        // Enlaces con target=_blank y window.open (OpenRouter, YouTube, documentación): al navegador del sistema,
        // como en la app 0.1.x. El canje de OpenRouter vuelve a 127.0.0.1 y lo resuelve el servidor.
        .with_new_window_req_handler(|url, _| {
            servidor::abrir_fuera(&url);
            NewWindowResponse::Deny
        })
        .with_permission_handler(|tipo| match tipo {
            PermissionKind::Microphone | PermissionKind::Camera => PermissionResponse::Allow,
            _ => PermissionResponse::Default,
        })
        .with_download_started_handler(|_, destino| {
            if !destino.is_absolute() {
                let nombre = destino.file_name().map(|n| n.to_os_string()).unwrap_or_else(|| "descarga".into());
                *destino = servidor::home().join("Downloads").join(nombre);
            }
            true
        });

    #[cfg(not(any(target_os = "linux", target_os = "dragonfly", target_os = "freebsd", target_os = "netbsd", target_os = "openbsd")))]
    let webview = builder.build(&window).expect("no pude crear la vista web");
    #[cfg(any(target_os = "linux", target_os = "dragonfly", target_os = "freebsd", target_os = "netbsd", target_os = "openbsd"))]
    let webview = {
        use tao::platform::unix::WindowExtUnix;
        use wry::WebViewBuilderExtUnix;
        builder.build_gtk(window.default_vbox().expect("sin caja gtk")).expect("no pude crear la vista web")
    };

    let mut rx_reintentar = Some(rx_reintentar);
    event_loop.run(move |event, _, control_flow| {
        *control_flow = ControlFlow::Wait;
        let _ = &window;
        match event {
            Event::NewEvents(StartCause::Init) => {
                #[cfg(target_os = "macos")]
                menu.init_for_nsapp();
                if let Some(rx) = rx_reintentar.take() {
                    let p = proxy.clone();
                    std::thread::spawn(move || vigia(p, rx));
                    let p = proxy.clone();
                    std::thread::spawn(move || vigia_idioma(p, idioma_inicial));
                }
            }
            Event::UserEvent(Ev::Abrir(url)) => {
                en_web.store(true, Ordering::SeqCst);
                let _ = webview.load_url(&url);
            }
            Event::UserEvent(Ev::Estado(titulo, detalle)) => {
                let llamada = format!("({}estado({},{}))", botones_js(&carga_actual()), js(&titulo), js(&detalle));
                if en_web.swap(false, Ordering::SeqCst) {
                    let _ = webview.load_html(&pagina(&llamada));
                } else {
                    let _ = webview.evaluate_script(&format!("window.estado && {llamada}"));
                }
            }
            Event::UserEvent(Ev::Apagado(titulo, detalle)) => {
                let llamada = format!("({}espera({},{}))", botones_js(&carga_actual()), js(&titulo), js(&detalle));
                if en_web.swap(false, Ordering::SeqCst) {
                    let _ = webview.load_html(&pagina(&llamada));
                } else {
                    let _ = webview.evaluate_script(&format!("window.espera && {llamada}"));
                }
            }
            Event::UserEvent(Ev::Fallo(titulo, detalle, registro)) => {
                let llamada = format!("({}fallo({},{},{}))", botones_js(&carga_actual()), js(&titulo), js(&detalle), js(&registro));
                if en_web.swap(false, Ordering::SeqCst) {
                    let _ = webview.load_html(&pagina(&llamada));
                } else {
                    let _ = webview.evaluate_script(&format!("window.fallo && {llamada}"));
                }
            }
            #[cfg(target_os = "macos")]
            Event::UserEvent(Ev::Idioma(nuevo)) => {
                menu = menu::crear(proxy.clone(), nuevo);
                menu.init_for_nsapp();
            }
            Event::UserEvent(Ev::Menu(id)) => match id.as_str() {
                "recargar" => {
                    let _ = webview.reload();
                }
                "inicio" | "navegador" => {
                    let p = proxy.clone();
                    std::thread::spawn(move || {
                        if let Some(url) = servidor::pase(&servidor::Config::cargar()) {
                            if id == "inicio" {
                                let _ = p.send_event(Ev::Abrir(url));
                            } else {
                                servidor::abrir_fuera(&url);
                            }
                        }
                    });
                }
                "registro" => servidor::mostrar_archivo(&servidor::Config::cargar().log()),
                _ => {}
            },
            Event::WindowEvent { event: WindowEvent::CloseRequested, .. } => *control_flow = ControlFlow::Exit,
            _ => {}
        }
    });
}

#[cfg(target_os = "macos")]
mod menu {
    use super::Ev;
    use muda::accelerator::{Accelerator, Code, Modifiers};
    use muda::{AboutMetadata, Menu, MenuEvent, MenuItem, PredefinedMenuItem, Submenu};
    use tao::event_loop::EventLoopProxy;

    /// Textos del menú en los dos idiomas de la app (el resto de la interfaz es la web, con su propio `tr`).
    pub struct Textos {
        acerca: &'static str, ocultar: &'static str, ocultar_otros: &'static str, mostrar_todo: &'static str, salir: &'static str,
        edicion: &'static str, deshacer: &'static str, rehacer: &'static str, cortar: &'static str, copiar: &'static str,
        pegar: &'static str, seleccionar_todo: &'static str,
        ver: &'static str, recargar: &'static str, inicio: &'static str, navegador: &'static str, registro: &'static str,
        pantalla_completa: &'static str,
        ventana: &'static str, minimizar: &'static str, zoom: &'static str, cerrar: &'static str,
    }

    pub fn textos(idioma: &str) -> Textos {
        if idioma == "en" {
            Textos {
                acerca: "About Neurona", ocultar: "Hide Neurona", ocultar_otros: "Hide Others", mostrar_todo: "Show All", salir: "Quit Neurona",
                edicion: "Edit", deshacer: "Undo", rehacer: "Redo", cortar: "Cut", copiar: "Copy", pegar: "Paste", seleccionar_todo: "Select All",
                ver: "View", recargar: "Reload", inicio: "Back to Home", navegador: "Open in Browser", registro: "Show Server Log",
                pantalla_completa: "Enter Full Screen",
                ventana: "Window", minimizar: "Minimize", zoom: "Zoom", cerrar: "Close Window",
            }
        } else {
            Textos {
                acerca: "Acerca de Neurona", ocultar: "Ocultar Neurona", ocultar_otros: "Ocultar otros", mostrar_todo: "Mostrar todo", salir: "Salir de Neurona",
                edicion: "Edición", deshacer: "Deshacer", rehacer: "Rehacer", cortar: "Cortar", copiar: "Copiar", pegar: "Pegar", seleccionar_todo: "Seleccionar todo",
                ver: "Ver", recargar: "Recargar", inicio: "Volver al inicio", navegador: "Abrir en el navegador", registro: "Ver el registro del servidor",
                pantalla_completa: "Pantalla completa",
                ventana: "Ventana", minimizar: "Minimizar", zoom: "Zoom", cerrar: "Cerrar ventana",
            }
        }
    }

    /// Sin menú, macOS no da Copiar, Pegar ni Salir con el teclado dentro de la vista web.
    pub fn crear(proxy: EventLoopProxy<Ev>, idioma: &str) -> Menu {
        let t = textos(idioma);
        let sep = || PredefinedMenuItem::separator();
        let acerca = AboutMetadata { name: Some("Neurona".into()), version: Some(env!("CARGO_PKG_VERSION").into()), ..Default::default() };
        let app = Submenu::with_items(
            "Neurona",
            true,
            &[
                &PredefinedMenuItem::about(Some(t.acerca), Some(acerca)),
                &sep(),
                &PredefinedMenuItem::hide(Some(t.ocultar)),
                &PredefinedMenuItem::hide_others(Some(t.ocultar_otros)),
                &PredefinedMenuItem::show_all(Some(t.mostrar_todo)),
                &sep(),
                &PredefinedMenuItem::quit(Some(t.salir)),
            ],
        )
        .expect("menú");
        let editar = Submenu::with_items(
            t.edicion,
            true,
            &[
                &PredefinedMenuItem::undo(Some(t.deshacer)),
                &PredefinedMenuItem::redo(Some(t.rehacer)),
                &sep(),
                &PredefinedMenuItem::cut(Some(t.cortar)),
                &PredefinedMenuItem::copy(Some(t.copiar)),
                &PredefinedMenuItem::paste(Some(t.pegar)),
                &PredefinedMenuItem::select_all(Some(t.seleccionar_todo)),
            ],
        )
        .expect("menú");
        let cmd = |m: Modifiers, c: Code| Some(Accelerator::new(m, c));
        let ver = Submenu::with_items(
            t.ver,
            true,
            &[
                &MenuItem::with_id("recargar", t.recargar, true, cmd(Modifiers::META, Code::KeyR)),
                &MenuItem::with_id("inicio", t.inicio, true, cmd(Modifiers::META | Modifiers::SHIFT, Code::KeyH)),
                &sep(),
                &MenuItem::with_id("navegador", t.navegador, true, None),
                &MenuItem::with_id("registro", t.registro, true, None),
                &sep(),
                &PredefinedMenuItem::fullscreen(Some(t.pantalla_completa)),
            ],
        )
        .expect("menú");
        let ventana = Submenu::with_items(
            t.ventana,
            true,
            &[
                &PredefinedMenuItem::minimize(Some(t.minimizar)),
                &PredefinedMenuItem::maximize(Some(t.zoom)),
                &sep(),
                &PredefinedMenuItem::close_window(Some(t.cerrar)),
            ],
        )
        .expect("menú");
        let menu = Menu::with_items(&[&app, &editar, &ver, &ventana]).expect("menú");
        let proxy = std::sync::Mutex::new(proxy);
        MenuEvent::set_event_handler(Some(move |e: MenuEvent| {
            if let Ok(p) = proxy.lock() {
                let _ = p.send_event(Ev::Menu(e.id().0.clone()));
            }
        }));
        menu
    }
}

#[cfg(test)]
mod pruebas_carga {
    use super::*;

    /// 26.12.17: la pantalla de carga en los dos idiomas, con la marca Neurona y sin nombres ajenos.
    #[test]
    fn la_pantalla_de_carga_habla_el_idioma_de_la_persona() {
        for (idioma, encendiendo, reintentar) in [("es", "Encendiendo tu Neurona…", "Reintentar"), ("en", "Starting your Neurona…", "Try again")] {
            let c = carga(idioma);
            assert_eq!(c.encendiendo, encendiendo);
            assert_eq!(c.reintentar, reintentar);
            let todo = [
                c.actualizando, c.encendiendo, c.preparando, c.no_encuentro, c.no_encuentro_detalle, c.falta_node, c.falta_node_detalle, c.no_pude, c.no_pudo,
                c.no_pudo_detalle, c.tarda, c.tarda_detalle, c.responde_sin_entrar, c.apagada, c.apagada_detalle, c.reintentar, c.registro, c.encender,
            ]
            .join(" ");
            for ajeno in ["Arbrain", "Levy", "Daniel"] {
                assert!(!todo.contains(ajeno), "{idioma}: {ajeno}");
            }
            assert!(todo.contains("Neurona"));
        }
        // 26.12.22: al volver de una actualización la pantalla lo dice; en un arranque normal, lo de siempre.
        for (idioma, titulo) in [("es", "Terminando de actualizar…"), ("en", "Finishing the update…")] {
            let c = carga(idioma);
            assert_eq!((c.titulo(true, c.apagada), c.titulo(false, c.apagada)), (titulo, c.apagada));
        }
        let en = carga("en");
        assert!(!format!("{} {} {}", en.no_pudo_detalle, en.tarda_detalle, en.apagada_detalle).contains(" tu "));
        // 26.12.22: el motivo técnico va al registro, no a la pantalla.
        assert!(!carga("es").responde_sin_entrar.contains("{}") && !en.responde_sin_entrar.contains("{}"));
        assert_eq!(botones_js(&en), "botones(\"Try again\",\"Show the full log\",\"Start now\"),");
    }
}
