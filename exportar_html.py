from pathlib import Path
import re
p=Path(__file__).resolve().parent
s=(p/'index.html').read_text()
s=re.sub(r'<link rel="stylesheet" href="([^"]+)">',lambda m:'<style>'+(p/m[1]).read_text()+'</style>',s)
s=re.sub(r'<script src="([^"]+)"></script>',lambda m:'<script>'+(p/m[1]).read_text()+'</script>',s)
(p/'Citi-Bike-NYC-V2-OSM.html').write_text(s)
