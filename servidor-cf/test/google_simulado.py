# Google simulado para probar la mudanza en local (datos inventados).
import json, hashlib, base64
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from urllib.parse import urlparse, parse_qs
TOKEN='a'*40
sal='sal-123'
ESTADO={"tpl":{"1":{"id":1,"n":"Cena","min":45,"dow":5,"quien":"S","area":"Cenas y loza"},"2":{"id":2,"n":"Loza","min":20,"dow":5,"quien":"P","area":"Cenas y loza"}},
 "extras":{},"ov":{},"ocultas":{},"notas":{"7":{"id":7,"de":"S","para":"P","texto":"hola","leida":False}},"propuestas":{},"periodicas":{"3":{"id":3,"n":"Arena","min":5,"cada":2,"quien":"S"}},
 "ajustes":{"correo":{"P":"p@example.com"},"avisoCorreo":{"P":True},"avisoManana":{"S":True}},"espacios":{"1":{"id":1,"quien":"S","dow":5,"desde":"18:00","hasta":"19:00"}},"fotos":{"invierno":"DRIVE1"},"bote":5,"lista":[1,2,3]}
PNG='data:image/png;base64,'+base64.b64encode(b'\x89PNG\r\n\x1a\n'+b'x'*50).decode()
LOG=[]
class H(BaseHTTPRequestHandler):
    def log_message(self,*a): pass
    def _send(self,o):
        b=json.dumps(o).encode(); self.send_response(200); self.send_header('Content-Type','application/json'); self.end_headers(); self.wfile.write(b)
    def do_GET(self):
        q={k:v[0] for k,v in parse_qs(urlparse(self.path).query).items()}
        if q.get('api')=='log': return self._send(LOG)
        if q.get('token')!=TOKEN: return self._send({"error":"Token no válido"})
        if q['api']=='exportar': return self._send({"datos":{"v":41,"estado":ESTADO},"secreto":"secreto-de-google","claves":{"S":sal+':'+hashlib.sha256((sal+':clave-samuel-1').encode()).hexdigest()},"correo":"relay-secreto","fotos":["DRIVE1","DRIVE2"]})
        if q['api']=='exportarFoto': return self._send({"data":PNG} if q['id']=='DRIVE1' else {"error":"no"})
        if q['api']=='cerrarExportacion': LOG.append(['cerrar',q.get('nuevo')]); return self._send({"ok":True})
        self._send({"error":"?"})
    def do_POST(self):
        n=int(self.headers.get('Content-Length',0)); b=json.loads(self.rfile.read(n) or b'{}'); LOG.append(['correo',b]); self._send({"ok":True})
ThreadingHTTPServer(('127.0.0.1',8799),H).serve_forever()
