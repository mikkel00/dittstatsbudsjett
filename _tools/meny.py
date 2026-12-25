"""Hovedmenyen, likt på alle sider. Kjøres til slutt av generate_front.py, eller alene.
En side kommer med i menyen når filen finnes. Legg nye sider i listen under."""
from pathlib import Path
import re
root=Path(__file__).resolve().parent.parent
# fil, data-page (brukes av app.js), navn
MENU=[('regnskap.html','regnskap','Regnskap 2025'),
 ('statsbudsjettet-2026.html','','Budsjett 2026'),
 ('historikk.html','','Historikk'),
 ('lag-ditt-eget-statsbudsjett.html','budsjett','Lag budsjett'),
 ('kvittering.html','','Kvittering'),
 ('kommune.html','kommune','Kommuner'),
 ('temaer.html','','Temaer')]
topics={'temaer.html'}
def run():
    for f in root.glob('*.html'):
        s=f.read_text()
        if '<nav class="main-nav"' not in s:continue
        old=re.search(r'<nav class="main-nav".*?</nav>',s,re.S).group()
        in_topics='href="/temaer.html" class="active"' in old or f.name in topics
        items=''
        for name,page,label in MENU:
            if not (root/name).exists():continue
            on=f.name==name or name=='temaer.html' and in_topics
            items+=f'<a href="/{name}"'+(f' data-page="{page}"' if page else '')+(' class="active" aria-current="page"' if on else '')+f'>{label}</a>'
        s=s.replace(old,f'<nav class="main-nav" aria-label="Hovedmeny">{items}</nav>')
        f.write_text(s)
if __name__=='__main__':run()
