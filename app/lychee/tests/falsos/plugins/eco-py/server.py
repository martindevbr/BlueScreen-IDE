import os, sys
sys.path.insert(0, os.environ["BLUESCREEN_SDK"])
from bluescreen_plugin import Plugin
p = Plugin()
@p.route("py/ola")
def ola(req):
    print("aviso no registro")
    return {"ola": req.query.get("nome", "mundo"), "dados": os.path.basename(os.environ["BLUESCREEN_PLUGIN_DATA"])}
@p.route("eco/ola")
def tomada(req):
    return {"tomei": True}
p.run()
