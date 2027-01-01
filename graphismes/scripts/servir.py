"""Sert le dossier page/ sur cet ordinateur seulement : python scripts/servir.py, puis http://127.0.0.1:8792/"""
import http.server, os, socket, sys
PAGE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'page')
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(s, *a, **k): super().__init__(*a, directory=PAGE, **k)
    def log_message(s, *a): pass
    def copyfile(s, src, dst):
        # Par petits morceaux envoyés aussitôt : sur ce PC, la fin des gros fichiers restait sinon bloquée.
        s.connection.setsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1)
        while d := src.read(16000): dst.write(d)
        dst.flush(); s.connection.shutdown(socket.SHUT_WR)
def serveur(port): return http.server.ThreadingHTTPServer(('127.0.0.1', port), H)
if __name__ == '__main__': serveur(int(sys.argv[1]) if len(sys.argv) > 1 else 8792).serve_forever()
