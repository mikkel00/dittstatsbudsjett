"""Bygg historikk.html av historikk_tall.json. Kjøres av generate_front.py, eller alene.
Tallene hentes med hent_historikk.js. Se over tekstene under når et nytt år legges til."""
from pathlib import Path
from html import escape as esc
import json

here=Path(__file__).resolve().parent
T=json.loads((here/'historikk_tall.json').read_text())
FIN='https://www.regjeringen.no/no/tema/okonomi-og-budsjett/statlig-okonomistyring/statsregnskapet/id438868/'
SSB='https://www.ssb.no/statbank/table/'
MVA='Staten begynte å føre momsen for de fleste statlige etater på en egen post. Derfor ble beløpet her litt lavere uten at det ble kuttet.'

# id: navn, hva posten er, [(år, hva som ble endret)], temaside
POSTS={
'alt':('Alle utgifter','Alt staten bruker i løpet av året, før lån og penger som settes inn i Oljefondet.',[],'regnskap'),
'alderspensjon':('Alderspensjon','Alderspensjon fra folketrygden. Tjenestepensjon fra jobben er ikke med.',[(2011,'Pensjonsreformen gjorde det mulig å ta ut alderspensjon fra 62 år.')],'alderspensjon'),
'ufore':('Uføretrygd og AAP','Uføretrygd, arbeidsavklaringspenger (AAP) og ordningene som fantes før AAP.',[(2010,'AAP erstattet rehabiliteringspenger, attføringspenger og tidsbegrenset uførestønad. Vi har lagt sammen de gamle og nye postene.'),(2015,'Uføretrygd ble skattlagt som lønn, og utbetalingene ble satt opp for å veie opp for skatten. Mye av hoppet skyldes dette.')],'sykepenger-uforetrygd'),
'sykepenger':('Sykepenger','Sykepengene folketrygden betaler. Det arbeidsgiveren betaler de første 16 dagene, er ikke med.',[],'sykepenger-uforetrygd'),
'dagpenger':('Dagpenger','Penger til folk som er arbeidsledige eller permitterte. Hoppet i 2020 og 2021 kom under pandemien.',[],'folketrygden'),
'foreldrepenger':('Foreldrepenger','Foreldrepenger, engangsstønad og andre ytelser ved fødsel og adopsjon.',[],'folketrygden'),
'barnetrygd':('Barnetrygd','Barnetrygden lå på rundt 15 milliarder kroner i året fra 2001 til 2018, mens prisene steg.',[],'barnetrygd'),
'sykehus':('Sykehus','Det staten betaler til de regionale helseforetakene. Tallene starter i 2003, fordi fylkene eide sykehusene fram til 2002.',[(2017,'Sykehusene begynte å få igjen moms, og bevilgningen ble satt ned like mye. Derfor ser veksten lavere ut dette året.')],'sykehus'),
'kommuner':('Kommuner og fylker','Rammetilskuddet til kommuner og fylker. Skatten de får inn selv, er ikke med.',[(2002,'Staten overtok sykehusene, og fylkene fikk mindre.'),(2004,'Kommunene begynte å få igjen moms gjennom en egen ordning. Rammetilskuddet gikk ned samme år.'),(2010,'Fylkene overtok mange riksveier og fikk penger til det.'),(2011,'Pengene til barnehager ble en del av rammetilskuddet. I 2010 var det rundt 26 milliarder kroner. Mesteparten av hoppet er altså flytting av penger.')],'rammetilskudd'),
'utdanning':('Universiteter og høyskoler','Tilskudd til universiteter og høyskoler. Studielån og stipend er ikke med. Vi har lagt sammen flere poster, fordi inndelingen er endret underveis.',[],'temaer'),
'forsvar':('Forsvar','Alt under Forsvarsdepartementet. I 2025 var 41 milliarder kroner militær støtte til Ukraina.',[(2015,MVA)],'forsvar'),
'politi':('Politi','Politiet og Politidirektoratet. PST, domstoler og fengsler er ikke med.',[(2015,MVA)],'justis'),
'vei':('Vei','Statens vegvesen og Nye Veier. Det folk betaler i bompenger, og det fylkene bruker på sine veier, er ikke med.',[(2010,'Rundt 17 000 kilometer riksvei ble overført til fylkene. Pengene fulgte med til rammetilskuddet.')],'samferdsel'),
'jernbane':('Jernbane','Skinner, stasjoner og statens kjøp av togreiser.',[(2017,'Jernbaneverket ble erstattet av Jernbanedirektoratet og Bane NOR. Vi har lagt sammen de gamle og nye postene.')],'samferdsel'),
'bistand':('Bistand','Internasjonal bistand. Utgifter til flyktninger i Norge som regnes som bistand, er med.',[(2002,'Bistandsbudsjettet fikk ny inndeling. Vi har lagt sammen de gamle og nye postene.'),(2014,'Klima- og skogsatsingen, rundt 3 milliarder kroner, ble flyttet til klima og miljø.')],'bistand'),
'kultur':('Kultur og medier','Blant annet NRK, teater, musikk, museer og frivillighet.',[(2020,'NRK-lisensen ble avviklet, og NRK kom inn i statsbudsjettet med 6 milliarder kroner. Det forklarer det meste av hoppet.')],'temaer'),
'landbruk':('Landbruk og mat','Mesteparten er støtte til bøndene gjennom jordbruksavtalen.',[],'temaer'),
'klima':('Klima og miljø','Blant annet naturvern, klimatiltak og Enova.',[(2014,'Klima- og skogsatsingen, rundt 3 milliarder kroner, ble flyttet hit fra bistand.'),(2018,'Støtten til Enova, rundt 3 milliarder kroner, ble flyttet hit fra energibudsjettet.')],'temaer'),
'renter':('Renter på statsgjelden','Det staten betaler i renter på lånene sine.',[],'regnskap'),
'inntekter':('Alle inntekter','Alt staten får inn, før lån og penger som hentes fra Oljefondet. Toppen i 2022 skyldes svært høye gasspriser.',[],'regnskap'),
'olje':('Olje og gass','Skatt fra oljeselskapene, statens egne andeler i feltene og utbytte fra Equinor. Tallet svinger med olje- og gassprisen.',[],'oljeinntekter'),
'skatt':('Skatt på inntekt og formue','Statens del av skatten fra folk og bedrifter. Oljeskatten og det som går rett til kommuner og fylker, er ikke med.',[],'regnskap'),
'mva':('Moms','Merverdiavgiften staten får inn når vi handler varer og tjenester.',[],'merverdiavgift'),
'arbeidsgiveravgift':('Arbeidsgiveravgift','Avgiften arbeidsgivere betaler av lønnen til de ansatte.',[],'folketrygden'),
'trygdeavgift':('Trygdeavgift','Avgiften som trekkes av lønn, trygd og pensjon.',[],'folketrygden'),
'bil':('Bil og drivstoff','Avgifter på kjøp og bruk av bil, og veibruksavgift på drivstoff.',[],'regnskap'),
'alkohol':('Alkohol og tobakk','Særavgiftene på alkohol og tobakk. Momsen er ikke med.',[],'regnskap'),
'strom':('Strøm','Avgiften på elektrisk kraft. Momsen er ikke med.',[],'regnskap')}
for side in ('ut','inn'):
    for i,s in T[side].items():
        assert i in POSTS and len(s)==len(T['aar']),i
# Poster der pengene er flyttet inn eller ut, så veksten ikke kan leses rett fram, og siste år det skjedde.
MOVED={'kommuner':2011,'ufore':2015,'sykehus':2017,'vei':2010,'kultur':2020,'klima':2018,'bistand':2014}
assert all(y in [b[0] for b in POSTS[i][2]] for i,y in MOVED.items())
assert sum(len(T[s]) for s in ('ut','inn'))==len(POSTS)

years=T['aar'];first,last=years[0],years[-1]
num=lambda x,d=0:f'{x:,.{d}f}'.replace(',','\u00a0').replace('.',',').replace('-','−')
def growth(s):
    """Prosent endring fra første til siste år, i faste priser."""
    a=next(i for i,v in enumerate(s) if v is not None)
    return 100*(s[-1]/(s[a]*T['kpi'][-1]/T['kpi'][a])-1)
def pct(x):return ('+' if round(x)>0 else '')+num(round(x))+'\u00a0%'
def spark(s):
    real=[None if v is None else v/k for v,k in zip(s,T['kpi'])]
    top=max(v for v in real if v is not None);n=len(real)-1
    pts=' '.join(f'{100*i/n:.1f},{25-22*v/top:.1f}' for i,v in enumerate(real) if v is not None)
    return f'<svg viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden="true"><polyline points="{pts}"/></svg>'
def listing(side):
    order=sorted(T[side],key=lambda i:(i not in ('alt','inntekter'),-T[side][i][-1]))
    return ''.join(f'<li><a href="#{i}">{spark(T[side][i])}<span>{esc(POSTS[i][0])}</span><b>{pct(growth(T[side][i]))}{'*' if i in MOVED else ''}</b></a></li>\n' for i in order)
def options(side):return ''.join(f'<option value="{i}">{esc(POSTS[i][0])}</option>' for i in T[side])

def build():
    from generate_front import shell,base,root
    data={k:v for k,v in T.items() if k not in ('ut','inn','bnpFast')}
    data['poster']={i:{'side':side,'navn':POSTS[i][0],'om':POSTS[i][1],'brudd':POSTS[i][2],'lenke':POSTS[i][3],'flyttet':MOVED.get(i,0),'v':s} for side in ('ut','inn') for i,s in T[side].items()}
    volume=100*(T['bnpFast'][-1]/T['bnpFast'][0]-1)
    gdp=100*(T['bnpLopende'][-1]/T['bnpLopende'][0]*T['kpi'][0]/T['kpi'][-1]-1)
    prices=100*(T['kpi'][-1]/T['kpi'][0]-1)
    wages=100*(T['lonn'][-1]/T['lonn'][0]*T['kpi'][0]/T['kpi'][-1]-1)
    desc=f'Se hvordan forsvar, sykehus, pensjon, moms og andre poster i statsbudsjettet har endret seg fra {first} til {last}, sammenlignet med BNP, prisvekst og reallønn.'
    body=f'''<main id="main-content" class="h-page" tabindex="-1"><div class="shell">
<h1>Hva har vokst siden {first}?</h1>
<p class="h-intro">Fra {first} til {last} steg prisene med {num(prices)} prosent. Reallønnen økte med {num(wages)} prosent, og økonomien (BNP) vokste med {num(gdp)} prosent utover prisveksten. Velg en post og se om den vokste mer eller mindre.</p>
<div class="h-grid">
<section class="h-list" aria-labelledby="h-list-title"><h2 id="h-list-title">Alle postene</h2>
<p>Vekst <span id="h-list-from">fra {first}</span> til {last}, utover prisveksten. * betyr at penger er flyttet inn i eller ut av posten underveis.</p>
<h3>Utgifter</h3><ul>{listing('ut')}</ul>
<h3>Inntekter</h3><ul>{listing('inn')}</ul></section>
<div class="h-main" id="h-app" hidden>
<div class="h-controls"><label class="h-pick"><span>Post</span><select class="felt" id="h-post"><optgroup label="Utgifter">{options('ut')}</optgroup><optgroup label="Inntekter">{options('inn')}</optgroup></select></label>
<label><span>Vis fra</span><select class="felt" id="h-from">{''.join(f'<option>{y}</option>' for y in years if y==first or y%5==0 and y<last-2)}</select></label></div>
<h2 id="h-name" tabindex="-1"></h2><p id="h-about"></p>
<p id="h-answer" aria-live="polite"></p>
<section class="h-figure" aria-labelledby="h-t1"><div class="h-head"><h3 id="h-t1">År for år</h3>
<div class="knapperad" role="group" aria-label="Vis beløpet som" id="h-measure"><button type="button" data-v="fast" aria-pressed="true">Dagens kroner</button><button type="button" data-v="bnp" aria-pressed="false">Andel av BNP</button><button type="button" data-v="hode" aria-pressed="false">Per innbygger</button><button type="button" data-v="lop" aria-pressed="false">Uten justering</button></div></div>
<p class="h-unit" id="h-u1"></p><div class="h-plot" id="h-bars"></div></section>
<ol class="h-breaks" id="h-breaks"></ol>
<section class="h-figure" aria-labelledby="h-t2"><div class="h-head"><h3 id="h-t2"></h3>
<div class="knapperad" role="group" aria-label="Prisvekst" id="h-price"><button type="button" data-v="uten" aria-pressed="true">Uten prisvekst</button><button type="button" data-v="med" aria-pressed="false">Med prisvekst</button></div></div>
<p class="h-unit" id="h-u2"></p><div class="h-legend" id="h-legend" role="group" aria-label="Vis eller skjul linjer"></div><div class="h-plot" id="h-lines"></div></section>
<details class="h-table"><summary>Se alle tallene i en tabell</summary><div id="h-table"></div></details>
<p id="h-link"></p>
</div></div>
<noscript><p>Slå på JavaScript for å se diagrammene. Listen over viser veksten for hver post.</p></noscript>
<section class="h-method"><h2>Slik har vi regnet</h2>
<div><p><strong>Dagens kroner</strong> betyr at vi har regnet om gamle beløp med konsumprisindeksen, så de kan sammenlignes med {last}.</p>
<p><strong>BNP</strong> er verdien av alt som produseres i Norge. Vi bruker BNP for Fastlands-Norge, som ikke tar med oljeutvinning og utenriks sjøfart. Ellers ville andelene svingt med oljeprisen. Vi trekker fra prisveksten med konsumprisindeksen, slik vi gjør for postene. Målt i mengde, slik SSB vanligvis gjør det, vokste BNP med {num(volume)} prosent.</p>
<p><strong>Reallønn</strong> er gjennomsnittlig årslønn når prisveksten er trukket fra. <strong>Produktivitet</strong> er hvor mye som blir produsert per arbeidstime i Fastlands-Norge.</p></div>
<div><p><strong>Poster som er flyttet.</strong> Staten endrer av og til hva som hører til en post. De største endringene vi kjenner til, er merket med nummer i diagrammet. Mindre flyttinger kan finnes uten at de er merket.</p>
<p><strong>Dette viser vi ikke.</strong> Barnehager og eldreomsorg betales nå mest gjennom rammetilskuddet til kommunene. Innvandring og integrering har byttet departement flere ganger. Da finnes det ingen egen linje som kan følges hele veien.</p></div>
<p class="h-sources">Kilder: <a href="{FIN}">Finansdepartementets uttrekk av bevilgningsregnskapet {first}–{last}</a> og SSBs tabeller for <a href="{SSB}09189">BNP</a>, <a href="{SSB}14711">konsumpriser</a>, <a href="{SSB}14858">lønn</a>, <a href="{SSB}09174">produktivitet</a> og <a href="{SSB}06913">befolkning</a>. Regnskapstallene er før lån og overføringer til og fra Oljefondet. Tall for BNP kan bli justert av SSB i ettertid.</p></section>
</div>
<script type="application/json" id="h-data">{json.dumps(data,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')}</script>
</main>'''
    url=base+'/historikk.html'
    schema={'@context':'https://schema.org','@type':'WebPage','url':url,'name':f'Statsbudsjettet fra {first} til {last}','description':desc,'inLanguage':'nb-NO','isPartOf':{'@type':'WebSite','url':base+'/','name':'Statsatlas'},'citation':FIN}
    page=shell('/historikk.html',f'Statsbudsjettet over tid: utvikling {first}–{last} | Statsatlas',desc,schema,'<link rel="stylesheet" href="/historikk.css?v=1"><script defer src="/historikk.js?v=1"></script>',body)
    (root/'historikk.html').write_text(page)
if __name__=='__main__':
    build()
    import meny
    meny.run()
