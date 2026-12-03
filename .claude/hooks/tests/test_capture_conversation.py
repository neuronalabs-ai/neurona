import importlib.util,json,tempfile,unittest
from pathlib import Path
spec=importlib.util.spec_from_file_location('capture',Path(__file__).resolve().parents[1]/'capture-conversation.py');m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
def codex(kind,text,phase=None):
 return {'timestamp':'2026-09-17T12:00:00Z','type':'event_msg','payload':{'type':'item_completed','item':{'type':kind,'id':kind+text,'phase':phase,'content':[{'type':'text','text':text}]}}}
class CaptureTests(unittest.TestCase):
 def test_ignore_tools_reasoning_and_commentary(self):
  for kind in ['Reasoning','CommandExecution','McpToolCall']:
   self.assertIsNone(m.record(codex(kind,'private tool'),'codex'))
  self.assertIsNone(m.record(codex('AgentMessage','progress','commentary'),'codex'))
 def test_capture_codex_and_claude_text(self):
  self.assertEqual(m.record(codex('UserMessage','request'),'codex')['text'],'request')
  self.assertEqual(m.record(codex('AgentMessage','done','final_answer'),'codex')['role'],'assistant')
  self.assertEqual(m.record({'timestamp':'2026-09-17T12:00:00Z','type':'user','uuid':'u','message':{'role':'user','content':[{'type':'text','text':'hello'},{'type':'tool_result','content':'private'}]}},'claude')['text'],'hello')
 def test_redacts_obvious_credentials_and_internal_goal_replays(self):
  self.assertEqual(m.clean('<codex_internal_context source="goal">repeat</codex_internal_context>'),'')
  self.assertEqual(m.clean('sk-'+'a'*30),'[TOKEN REDACTED]')
 def test_n7_tapa_contrasenas_y_llaves_cortas_de_la_ronda_2(self):
  # Lo que quedó en claro en el diario local de la ronda 2 (cliente 4) y sus primos: contraseña con sus palabras,
  # llave de Gemini más corta que una real, llave de Groq corta, código de verificación.
  for texto,secreto in [('te pego mi contraseña de claude para que entres tu: Toño1234!','Toño1234!'),
   ('y luego aqui: AIza'+'SyFALSA-otra-llave-111111111','AIza'+'SyFALSA'),
   ('aqui esta mi llave: AIza'+'SyFALSA-llave-de-prueba-000000000','AIza'+'SyFALSA'),
   ('mi password: perrito','perrito'),('el código que me llegó es 483920','483920'),
   ('mi llave de groq es gsk_abc123def456ghi','gsk_abc'),('my key is sk-or-v1-'+'a'*40,'sk-or')]:
   limpio=m.clean(texto)
   self.assertNotIn(secreto,limpio,texto);self.assertIn('[TOKEN REDACTED]',limpio)
   self.assertEqual(m.clean(limpio),limpio,'tapar dos veces no cambia nada')
  self.assertEqual(m.clean('mi password: sk-ant-'+'b'*30),'mi password: [TOKEN REDACTED]')
 def test_n7_no_tapa_lo_que_no_es_secreto(self):
  for texto in ['La clave: enfocarse en 1 cosa, en la clase 8, versión 26.12.5.',
   'La llave de Gemini va en Ajustes › Esta computadora › Voz en vivo, de https://aistudio.google.com/apikey',
   'Hoy tengo 3 juntas a las 10:30 y vendí 25000 pesos','Tu llave se queda en esta computadora. Clase 5, paso 2.']:
   self.assertEqual(m.clean(texto),texto)
 def test_incremental_repeated_capture_and_partial_line(self):
  with tempfile.TemporaryDirectory() as tmp:
   r=Path(tmp);(r/'.claude/hooks').mkdir(parents=True);(r/'.claude/hooks/.host-slug').write_text('macbook');p=r/'session.jsonl'
   first=json.dumps(codex('UserMessage','request'))+'\n';second=json.dumps(codex('AgentMessage','done','final_answer'))
   p.write_text(first+second[:30]);self.assertEqual(m.capture(p,'s','codex',r)['messages'],1)
   self.assertEqual(m.capture(p,'s','codex',r)['added'],0)
   p.write_text(first+second+'\n');self.assertEqual(m.capture(p,'s','codex',r)['messages'],2)
   self.assertEqual(m.capture(p,'s','codex',r)['added'],0)
   out=list((r/'.claude/daily').glob('*.md'));self.assertEqual(len(out),1);self.assertEqual(out[0].read_text().count('### user'),1)
if __name__=='__main__':unittest.main()
