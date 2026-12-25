"""Build the front page and the tax receipt from the accounts, then every topic page.
Run from any directory with Python 3. Review the short texts below when changing year."""
from generate_topics import *

ut=totals['ut']
by_group=defaultdict(int)
for (g,_),ps in groups['ut'].items():by_group[g]+=amt(ps)
sub=lambda g,s:amt(groups['ut'][g,s])
post=lambda ch,p:amt([x for x in db['posts'] if x['side']=='ut' and x['ch']==ch and x['post']==p])
whole=lambda ore:money(Decimal(ore)/100,0).replace(' ','\u00a0')
b0=lambda ore:bn(ore,0)

nav=template[template.index('<a class="skip"'):template.index('<main ')]
nav=re.sub('<button type="button" aria-label="Søk i regnskapet".*?</button>','',nav)

def shell(path,title,desc,schema,scripts,body,early=''):
    url=base+path
    return f'''<!doctype html>
<html lang="nb">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#ffffff">{early}
<title>{esc(title)}</title>
<meta name="description" content="{esc(desc)}">
<link rel="canonical" href="{url}">
<meta property="og:locale" content="nb_NO">
<meta property="og:site_name" content="Statsatlas">
<meta property="og:type" content="website">
<meta property="og:title" content="{esc(title)}">
<meta property="og:description" content="{esc(desc)}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{base}/stortinget.webp">
<meta property="og:image:alt" content="Stortinget">
<meta name="twitter:card" content="summary_large_image">
<meta name="referrer" content="strict-origin-when-cross-origin">
<script type="application/ld+json">{json.dumps(schema,ensure_ascii=False)}</script>
<script src="/theme.js?v=2"></script><link rel="icon" href="/mark.svg" type="image/svg+xml">
<link rel="stylesheet" href="/style.css?v=2"><link rel="stylesheet" href="/atlas.css?v=2"><link rel="stylesheet" href="/tema.css?v=2"><link rel="stylesheet" href="/forside.css?v=2"><link rel="stylesheet" href="/felles.css?v=2">
<script defer src="/samtykke.js?v=tema4"></script>{scripts}
</head>
<body class="topic-shell">
{nav}{body}
{footer}
</body></html>
'''

# Front page -------------------------------------------------------------
notes=[
 ('Folketrygden','Pensjon, sykepenger og trygd',f"Folketrygden er den klart største regningen. Bare alderspensjonen kostet {b0(sub('Folketrygden','Alderspensjon'))} milliarder kroner.",'/folketrygden.html'),
 ('Forsvar, justis og utenriks','Forsvar, politi og bistand',f"Militært forsvar kostet {b0(sub('Forsvar, justis og utenriks','Militært forsvar'))} milliarder kroner. {b0(post('1700','79'))} av dem var militær støtte til Ukraina.",'/forsvar.html'),
 ('Kommuner og distrikter','Kommuner og distrikter','Nesten alt går videre til kommuner og fylker, som bruker pengene på blant annet skole og eldreomsorg.','/rammetilskudd.html'),
 ('Helse og omsorg','Sykehus og helse',f"Det aller meste går til sykehus og annen spesialisthelsetjeneste: {b0(sub('Helse og omsorg','Spesialisthelsetjenester'))} milliarder kroner.",'/sykehus.html'),
 ('Utdanning, kultur og samferdsel','Utdanning, vei, tog og kultur',f"Utdanning og forskning fikk {b0(sub('Utdanning, kultur og samferdsel','Kunnskapsformål'))} milliarder kroner. Vei, tog og annen transport fikk {b0(sub('Utdanning, kultur og samferdsel','Innenlands transport'))}.",'/samferdsel.html'),
 ('Andre statsutgifter','Alt det andre','Blant annet barnetrygd, landbruk, klima, skatteetaten og driften av staten.','/temaer.html')]
assert set(by_group)=={n[0] for n in notes}
# Hundred whole kroner: round down, then hand out the rest by largest remainder.
exact={g:Decimal(100*v)/ut for g,v in by_group.items()}
hundred={g:int(x) for g,x in exact.items()}
for g in sorted(exact,key=lambda g:exact[g]-hundred[g],reverse=True)[:100-sum(hundred.values())]:hundred[g]+=1
coins=''.join(f'<i class="k{i}{"" if i==0 else " dim"}"></i>'*hundred[n[0]] for i,n in enumerate(notes))
picks=''.join(f'<button type="button" aria-pressed="{"true" if i==0 else "false"}" data-note="{esc(n[2])}" data-link="{n[3]}"><i class="k{i}" aria-hidden="true"></i><span>{n[1]}</span><strong>{hundred[n[0]]} kr</strong></button>\n' for i,n in enumerate(notes))
# Sider som ikke finnes ennå, hoppes over.
ways=''.join(f'<a href="/{f}"><strong>{t}</strong><span>{d}</span></a>' for f,t,d in [
 ('kvittering.html','Få kvittering på skatten din','Skriv inn et beløp og se hvor pengene går.'),
 ('statsbudsjettet-2026.html','Se budsjettet for 2026','Hva staten planla å bruke i år.'),
 ('historikk.html','Følg utviklingen over tid','Se hva som har vokst og krympet.'),
 ('lag-ditt-eget-statsbudsjett.html','Lag ditt eget statsbudsjett','Kutt, øk og se hva som skjer med balansen.'),
 ('kommune.html','Finn kommunen din','Se penger fra staten der du bor.')] if (root/f).exists() or f=='kvittering.html')
a,b,c,d,e=whole(ut).split('\u00a0')
second=round(ut/100/365/86400)
links=re.search(r'<nav class="topic-links".*?</nav>',template,re.S).group()
desc=f'Staten brukte {bn(ut)} milliarder kroner i 2025. Se hva hver hundrelapp gikk til, og få kvittering på skatten din.'
front=f'''<main id="main-content" tabindex="-1">
<section class="f-hero"><div class="shell">
<h1><span class="f-intro">I 2025 brukte staten</span> <span class="f-number"><span>{a}&nbsp;{b}&nbsp;{c}</span> <span>{d}&nbsp;{e}&nbsp;kr</span></span></h1>
<div class="f-under"><p>Det er {whole(second*100)} kroner i sekundet. <span id="f-live" hidden>Siden du åpnet siden: <b id="f-spent" data-second="{second}">0&nbsp;kr</b></span></p>
<a class="f-cta" href="/kvittering.html">Hvor ble det av dine?</a></div>
</div></section>
<div class="shell f-body">
<section class="f-hundred" aria-labelledby="hundred-title">
<h2 id="hundred-title">Av hver hundrelapp</h2>
<div class="f-split"><div class="f-coins" aria-hidden="true">{coins}</div>
<div><div class="f-picks">{picks}</div>
<p class="f-note" aria-live="polite"><span id="f-note">{notes[0][2]}</span> <a id="f-more" href="{notes[0][3]}">Se mer</a></p></div></div>
</section>
<nav class="f-ways" aria-label="Prøv selv">{ways}</nav>
<section class="f-deep"><h2>Vil du grave dypere?</h2>
<p>Staten fikk inn {bn(totals['inn'])} milliarder kroner og brukte {bn(ut)} i 2025, før lån og overføringer til og fra Oljefondet. I statsregnskapet kan du følge pengene helt ned til den enkelte posten.</p>
<p><a class="f-button" href="/regnskap.html">Utforsk statsregnskapet 2025</a></p>
{links}</section>
</div>
</main>'''
# Addresses such as /#regnskap?side=ut were shared before the accounts got a page of their own.
early='''
<script>if(/^#(regnskap|budsjett|kommune|kilder)(\\?|$)/.test(location.hash))location.replace('/regnskap.html'+location.search+location.hash)</script>'''
(root/'index.html').write_text(shell('/','Hva bruker staten pengene på? Statsregnskapet 2025 | Statsatlas',desc,
 {'@context':'https://schema.org','@type':'WebSite','name':'Statsatlas','alternateName':'Ditt statsbudsjett','url':base+'/','inLanguage':'nb-NO'},
 '<script defer src="/forside.js"></script>',front,early))

# Receipt ----------------------------------------------------------------
def acc(*r):return deep('ut',list(r))
F,H,J,U,A,K='Folketrygden','Helse og omsorg','Forsvar, justis og utenriks','Utdanning, kultur og samferdsel','Andre statsutgifter','Kommuner og distrikter'
lines=[('Alderspensjon',F,'Alderspensjon','/alderspensjon.html'),
 ('Kommuner og fylker',K,'Kommunesektoren mv.','/rammetilskudd.html'),
 ('Sykdom og uførhet',F,'Inntektssikring ved sykdom, arbeidsavklaring og uførhet','/sykepenger-uforetrygd.html'),
 ('Sykehus',H,'Spesialisthelsetjenester','/sykehus.html'),
 ('Forsvar',J,'Militært forsvar','/forsvar.html'),
 ('Utdanning og forskning',U,'Kunnskapsformål',None),
 ('Vei, tog og transport',U,'Innenlands transport','/samferdsel.html'),
 ('Politi og domstoler',J,'Justissektoren','/justis.html'),
 ('Bistand',J,'Internasjonal bistand','/bistand.html'),
 ('Barn og familie',A,'Barn og familie','/barnetrygd.html'),
 ('Landbruk og mat',A,'Landbruk og mat',None),
 ('Klima og miljø',A,'Klima og miljø',None),
 ('Kultur',U,'Kulturformål',None)]
start=150000
left=start;items=''
for name,g,s,href in lines:
    v=sub(g,s);kr=int((Decimal(start)*v/ut).quantize(Decimal(1),rounding=ROUND_HALF_UP));left-=kr
    items+=f'<li data-share="{v/ut:.8f}"><a href="{href or acc(g,s)}">{name}</a><b>{whole(kr*100)}</b></li>\n'
items+=f'<li data-rest><a href="/temaer.html">Alt det andre</a><b>{whole(left*100)}</b></li>'
quick=''.join(f'<button type="button" data-amount="{n}">{whole(n*100)}</button>' for n in (50000,100000,150000,300000))
title='Hvor går skatten din? Få din egen kvittering | Statsatlas'
desc='Skriv inn hvor mye du betaler i skatt, og se hvor mye som går til pensjon, sykehus, forsvar, vei og skole. Basert på statsregnskapet for 2025.'
receipt=f'''<main id="main-content" class="r-page" tabindex="-1"><div class="shell r-grid">
<div class="r-form"><h1>Hvor går skatten din?</h1>
<label for="skatt">Hvor mye betalte du i skatt?</label>
<div class="r-field"><input id="skatt" type="text" inputmode="numeric" autocomplete="off" maxlength="14" value="{whole(start*100)}"><span aria-hidden="true">kr</span></div>
<div class="r-quick" role="group" aria-label="Velg et beløp">{quick}</div>
<p>Du finner beløpet på skattemeldingen. Det du skriver, blir i nettleseren din og sendes ikke til oss.</p></div>
<div class="r-side"><section class="r-paper" aria-labelledby="r-title"><h2 id="r-title"><span>Skattekvittering</span><span>Regneeksempel 2025</span></h2>
<ul>{items}</ul>
<p class="r-total"><span>Totalt</span><b id="r-total">{whole(start*100)}&nbsp;kr</b></p></section>
<div class="r-share" hidden><button type="button" id="r-share">Del kvitteringen</button><p id="r-status" role="status">Bildet viser beløpet du skrev inn.</p></div></div>
<section class="r-about"><h2>Slik er det regnet ut</h2>
<p>Kvitteringen er et regneeksempel. Vi fordeler beløpet ditt på samme måte som staten fordelte utgiftene sine i 2025, før lån og overføringer til Oljefondet. Skatt er ikke øremerket, og en del av inntektsskatten går rett til kommunen og fylket der du bor. Staten har også andre inntekter, som moms og oljepenger.</p>
<p>Kilde: <a href="{db['sources']['report']}">Statsrekneskapen 2025</a>. <a href="/kilder.html">Les om kilder og metode</a>.</p></section>
</div></main>'''
(root/'kvittering.html').write_text(shell('/kvittering.html',title,desc,
 {'@context':'https://schema.org','@type':'WebPage','url':base+'/kvittering.html','name':'Hvor går skatten din?','description':desc,'inLanguage':'nb-NO','isPartOf':{'@type':'WebSite','url':base+'/','name':'Statsatlas'},'citation':db['sources']['report']},
 '<script defer src="/kvittering.js"></script>',receipt))
if __name__=='__main__':
    import generate_historikk
    generate_historikk.build()
import meny
meny.run()
