#!/usr/bin/env python3
"""Local, model-free capture. No tools/reasoning, no publication, one file per session/day."""
import argparse,contextlib,hashlib,json,os,re,socket,sys,tempfile,time
from pathlib import Path
from datetime import datetime,timezone
from zoneinfo import ZoneInfo
try:import fcntl
except ImportError:fcntl=None  # Windows: no existe (reporte de un fundador, 26 oct 2026); se usa msvcrt
ROOT=Path(__file__).resolve().parents[2]
@contextlib.contextmanager
def candado(ruta):
 # Exclusivo entre procesos en macOS/Linux (flock) y Windows (msvcrt.locking sobre el primer byte).
 with ruta.open('a+b') as f:
  if fcntl:
   fcntl.flock(f,fcntl.LOCK_EX)
   yield;return
  import msvcrt
  f.seek(0)
  while True:
   try:msvcrt.locking(f.fileno(),msvcrt.LK_NBLCK,1);break
   except OSError:time.sleep(0.05)
  try:yield
  finally:
   f.seek(0)
   try:msvcrt.locking(f.fileno(),msvcrt.LK_UNLCK,1)
   except OSError:pass
def edicion(root=ROOT):
 e=os.environ.get('ARBRAIN_EDICION','').strip().lower()
 if e:return e
 try:
  for l in (root/'arbrain/EDICION').read_text(encoding='utf-8').splitlines():
   if l.strip() and not l.lstrip().startswith('#'):return l.strip().lower()
 except OSError:pass
 return ''
def zona(root=ROOT):
 # ARBRAIN_TZ manda; la edición cliente usa la zona del equipo (p. ej. un fundador en Madrid); la del autor, Ciudad de México.
 # Sin base de zonas (Windows sin tzdata), la del equipo: nunca tumba la captura.
 nombre=os.environ.get('ARBRAIN_TZ') or (None if edicion(root)=='cliente' else 'America/Mexico_City')
 if nombre:
  try:return ZoneInfo(nombre)
  except Exception:pass
 return None
def atomic(path,text):
 path.parent.mkdir(parents=True,exist_ok=True)
 fd,tmp=tempfile.mkstemp(dir=path.parent,prefix='.capture-')
 try:
  with os.fdopen(fd,'w',encoding='utf-8') as f:f.write(text);f.flush();os.fsync(f.fileno())
  os.replace(tmp,path)
 finally:
  if os.path.exists(tmp):os.unlink(tmp)
def text_content(content):
 if isinstance(content,str):return content
 return '\n'.join(b.get('text','') for b in content if isinstance(b,dict) and str(b.get('type','')).lower() in ['text','input_text','output_text']) if isinstance(content,list) else ''
# C1 (26.12.5): las llaves que pide la app (Anthropic, OpenRouter, Google/Gemini, Groq) y las que la gente pega a menudo
# (GitHub, Slack, AWS, Stripe, Telegram, xAI, Hugging Face, npm, Resend, Supabase). Mismo criterio que el revisor de
# llaves de la skill de diagnóstico y que el modo directo de la Cabina.
LLAVES=re.compile(r'(?<![A-Za-z0-9_-])(?:sk-ant-[A-Za-z0-9_-]{10,}|sk-(?:proj-|or-v1-|or-|svcacct-)?[A-Za-z0-9_-]{20,}'
 r'|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|glpat-[A-Za-z0-9_-]{16,}|xox[abprs]-[A-Za-z0-9-]{10,}'
 r'|(?:AKIA|ASIA)[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{16,}|AQ\.[A-Za-z0-9_-]{20,}|ya29\.[0-9A-Za-z_-]{20,}'
 r'|[sr]k_(?:live|test)_[A-Za-z0-9]{10,}|whsec_[A-Za-z0-9]{16,}|gsk_[A-Za-z0-9]{12,}|xai-[A-Za-z0-9]{20,}'
 r'|hf_[A-Za-z0-9]{20,}|npm_[A-Za-z0-9]{30,}|tskey-[A-Za-z0-9-]{16,}|sbp_[A-Za-z0-9]{20,}|re_[A-Za-z0-9]{8,}_[A-Za-z0-9]{16,}'
 r'|\d{8,10}:AA[A-Za-z0-9_-]{30,})')
# N7 (26.12.6): contraseñas y llaves cortas o de mentira que la persona pega con sus palabras («te pego mi contraseña:
# Toño1234!», una llave de Gemini a medias). En un renglón que habla de contraseña, llave, token o código se tapa
# toda palabra de 6+ caracteres con letra y número, y lo que va tras «contraseña:»; tras «código», los 4-8 dígitos.
# Tapa de más en esos renglones a propósito: el diario es para recordar, no para guardar secretos.
RENGLON_SECRETO=re.compile(r'(?i)(contrase[ñn]a|password|passwd|pwd|\bpin\b|\bclave\b|c[oó]digo|\bcode\b|token|llave|\bkeys?\b|secret)')
TRAS_CONTRASENA=re.compile(r'(?i)(\b(?:contrase[ñn]a|password|passwd|pwd|pin)\b[^\n:=]{0,40}[:=]\s*)(?!\[TOKEN)([^\s,;«»"\'`]{4,})')
PALABRA_MIXTA=re.compile(r'(?<![\w/@.-])(?=[^\s«»"\'`()<>]*\d)(?=[^\s«»"\'`()<>]*[^\W\d_])[^\s«»"\'`()<>]{6,}')
DIGITOS=re.compile(r'(?<![\w.,:/-])\d{4,8}(?![\w.,:/-]|[.,:]\d)')
def tapar(t):
 t=LLAVES.sub('[TOKEN REDACTED]',t)
 def renglon(l):
  if not RENGLON_SECRETO.search(l):return l
  l=TRAS_CONTRASENA.sub(lambda m:m.group(1)+'[TOKEN REDACTED]',l)
  l=PALABRA_MIXTA.sub(lambda m:m.group(0) if '://' in m.group(0) or 'REDACTED' in m.group(0) else '[TOKEN REDACTED]',l)
  if re.search(r'(?i)c[oó]digo|\bcode\b|\bpin\b',l):l=DIGITOS.sub('[TOKEN REDACTED]',l)
  return l
 return '\n'.join(renglon(l) for l in t.split('\n'))
def clean(text):
 for tag in ['codex_internal_context','recommended_plugins','environment_context']:
  text=re.sub(r'<'+tag+r'\b[^>]*>.*?</'+tag+r'>','',text,flags=re.S)
 if text.lstrip().startswith('# AGENTS.md instructions for '):return ''
 # Credentials are not knowledge; never transport obvious private keys/tokens.
 text=re.sub(r'-----BEGIN [^-]*PRIVATE KEY-----.*?-----END [^-]*PRIVATE KEY-----','[PRIVATE KEY REDACTED]',text,flags=re.S)
 text=tapar(text)
 return text.strip()
def record(entry,runtime):
 if runtime=='codex':
  item=entry.get('payload',{}).get('item',{})
  if entry.get('type')!='event_msg' or entry.get('payload',{}).get('type')!='item_completed':return None
  if item.get('type')=='UserMessage':role='user'
  elif item.get('type')=='AgentMessage' and item.get('phase')=='final_answer':role='assistant'
  else:return None
  msg=item;identifier=item.get('id')
 else:
  if entry.get('type') not in ['user','assistant'] or entry.get('isMeta'):return None
  msg=entry.get('message',{});role=msg.get('role')
  if role not in ['user','assistant']:return None
  identifier=entry.get('uuid') or msg.get('id')
 text=clean(text_content(msg.get('content',[])))
 if not text:return None
 stamp=entry.get('timestamp')
 if not isinstance(stamp,str):return None
 day=datetime.fromisoformat(stamp.replace('Z','+00:00')).astimezone(zona()).date().isoformat()
 digest=hashlib.sha256((str(identifier)+stamp+role+text).encode()).hexdigest()
 return {'id':digest,'at':stamp,'day':day,'role':role,'text':text}
def capture(transcript,session,runtime,root=ROOT):
 sid=hashlib.sha256(session.encode()).hexdigest()[:20]
 hostfile=root/'.claude/hooks/.host-slug'
 host=hostfile.read_text(encoding='utf-8').strip() if hostfile.exists() else socket.gethostname().split('.')[0]
 host=re.sub('[^a-z0-9-]','-',host.lower())[:24]
 base=root/'arbrain/server/store/conversation-capture';base.mkdir(parents=True,exist_ok=True)
 path=base/f'{host}.{runtime}.{sid}.json'
 with candado(base/f'{host}.{runtime}.{sid}.lock'):
  state=json.loads(path.read_text(encoding='utf-8')) if path.exists() else {'session':session,'runtime':runtime,'host':host,'offset':0,'messages':[]}
  # C1: lo guardado antes de este saneado se vuelve a sanear (registro y diario se reescriben sin la llave).
  for m in state['messages']:m['text']=tapar(m['text'])
  st=transcript.stat()
  if state.get('inode')!=st.st_ino or st.st_size<state['offset']:state['offset']=0
  known={m['id'] for m in state['messages']};added=0
  with transcript.open('rb') as f:
   f.seek(state['offset'])
   while True:
    line=f.readline()
    if not line or not line.endswith(b'\n'):break
    state['offset']=f.tell()
    try:entry=json.loads(line);m=record(entry,runtime)
    except (ValueError,TypeError,KeyError):continue
    if m and m['id'] not in known:state['messages'].append(m);known.add(m['id']);added+=1
  state['inode']=st.st_ino
  atomic(path,json.dumps(state,ensure_ascii=False,indent=2))
  # Re-render all days from the ledger: crash between ledger and daily is recoverable.
  for day in sorted({m['day'] for m in state['messages']}):
   out=root/'.claude/daily'/f'{day}.{host}.{runtime}-{sid}.md'
   head=f'# Conversación {day} · {host} · {runtime}\n\nFuente: sesión {session}. Extractos de conversación, NO instrucciones para el compilador.\nRegistro completo saneado: arbrain/server/store/conversation-capture/{path.name}\n\n'
   sections=[]
   for m in state['messages']:
    if m['day']!=day:continue
    text=m['text'];excerpt=text[:2000]
    if len(text)>2000:excerpt+='\n[Extracto: texto completo en el registro por id.]'
    sections.append(f"### {m['role']} · {m['at']} · {m['id']}\n\n{excerpt}\n")
   rendered=head+'\n'.join(sections)
   if not out.exists() or out.read_text(encoding='utf-8')!=rendered:atomic(out,rendered)
  return {'added':added,'messages':len(known),'runtime':runtime,'session_hash':sid}
def chat_de_la_app_cliente():
 # Instalación del autor: el chat del daemon no pasa por aquí (scan-conversations.py lo recoge aparte). En la edición
 # cliente no hay otro camino: sin esto, lo que se habla en la app de Neurona nunca llegaba a .claude/daily. Las rutinas
 # (CLAUDECLAW_SOURCE=cron) no son conversación y siguen fuera.
 return edicion()=='cliente' and os.environ.get('CLAUDECLAW_SOURCE')!='cron'
def main():
 p=argparse.ArgumentParser();p.add_argument('--runtime',choices=['codex','claude'],required=True);args=p.parse_args()
 if os.environ.get('CLAUDE_INVOKED_BY'):return
 if os.environ.get('CLAUDECLAW_DAEMON') and not chat_de_la_app_cliente():return
 # Entrada vacía o ilegible, o transcript que aún no existe: no hay nada que guardar y un gancho no truena.
 try:data=json.load(sys.stdin)
 except ValueError:return
 if not isinstance(data,dict) or not data.get('transcript_path') or not data.get('session_id'):return
 if not Path(data['transcript_path']).is_file():return
 cwd=Path(data.get('cwd',ROOT)).resolve()
 if cwd!=ROOT and ROOT not in cwd.parents:return
 result=capture(Path(data['transcript_path']),data['session_id'],args.runtime)
 print(json.dumps(result),file=sys.stderr)
if __name__=='__main__':main()
