"""Build the public 2025 topic pages from the site's own accounts, in øre.
Run from any directory with Python 3. Review narrative and routes when changing year."""
from collections import defaultdict
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path
from html import escape as esc
from urllib.parse import urlencode
from xml.etree import ElementTree as ET
import json,re

root = Path(__file__).resolve().parent.parent
topics = json.loads((root/'_tools/topics.json').read_text())
db = json.loads((root/'accounts.json').read_text(),parse_float=Decimal)
details = json.loads((root/'detail.json').read_text())['posts']
base='https://dittstatsbudsjett.no'
template=(root/'regnskap.html').read_text()
head=template[template.index('<a class="skip"'):template.index('<main ')]
head=re.sub('<button type="button" aria-label="Søk i regnskapet".*?</button>','',head)
head=head.replace('href="/temaer.html"','href="/temaer.html" class="active" aria-current="page"')
footer=template[template.index('<footer>'):template.index('</footer>')+9]
def money(n,d=1):
    x=Decimal(n).quantize(Decimal(1).scaleb(-d),rounding=ROUND_HALF_UP)
    return f'{x:,.{d}f}'.replace(',',' ').replace('.',',').replace('-','−')
def bn(ore,d=1):return money(Decimal(ore)/10**11,d)
def fmt(ore):
    if abs(ore)>=10**11:return bn(ore)+' mrd. kr'
    if abs(ore)>=10**8:return money(Decimal(ore)/10**8)+' mill. kr'
    return money(Decimal(ore)/100,0)+' kr'
def amt(ps,k='amount'):return sum(int(round((p[k] or 0)*100)) for p in ps)
def deep(side,route,sim=False):
    url='/lag-ditt-eget-statsbudsjett.html#budsjett?' if sim else '/regnskap.html#regnskap?'
    return url+esc(urlencode([('side',side)]+[('n',x) for x in route]))
def link(slug,label):return f'<a href="/{slug}.html">{esc(label)}</a>'

sides={'ut':'Utgifter','inn':'Inntekter'}
groups={s:defaultdict(list) for s in sides}
for post in db['posts']:
    if post['scope']=='ordinary':groups[post['side']][post['group'],post['sub']].append(post)
totals={s:sum(amt(g) for g in groups[s].values()) for s in sides}
extra={
 'sykehus': ('https://www.regjeringen.no/no/tema/helse-og-omsorg/sykehus/innsikt/statleg-finansiering-av-dei-regionale-helseforetaka/id227797/','Slik finansieres helseforetakene'),
 'merverdiavgift':('https://www.regjeringen.no/no/tema/okonomi-og-budsjett/skatter-og-avgifter/avgiftssatser-2027/id3173439/','Avgiftssatser i 2026 og 2027')}
labels={'sykehus':'Sykehus','merverdiavgift':'Moms og merverdiavgift',
'rammetilskudd':'Rammetilskudd',
'barnetrygd':'Barnetrygd og familie'}
kicker={'forsvar':'Slik fordeles forsvarsutgiftene','sykehus':'Hvordan finansieres sykehusene?','samferdsel':'Veivedlikehold eller investeringer?','bistand':'Hvor mye gikk til Ukraina og naboland?','alderspensjon':'Hva består alderspensjonen av?','justis':'Hvor mye gikk til politiet?','merverdiavgift':'Hva ble bokført i moms?',
'sykepenger-uforetrygd':'Hva kostet uføretrygd, sykepenger og AAP?',
'rammetilskudd':'Hvor mye gikk til kommunene?',
'barnetrygd':'Hvor mye kostet barnetrygden?'}
more={'forsvar':'Er militær støtte til Ukraina inkludert?','sykehus':'Kan jeg se hva hvert sykehus fikk?','samferdsel':'Hvor finner jeg Nye Veier?','bistand':'Ble hele beløpet sendt til utlandet?','alderspensjon':'Hva får en enkelt pensjonist?','justis':'Er PST med i politiets utgifter?','merverdiavgift':'Hvorfor er noen måneder negative?',
'sykepenger-uforetrygd':'Er all sykelønn med i tallet?',
'rammetilskudd':'Er dette alt kommunene får inn?',
'barnetrygd':'Er foreldrepenger med?'}
titles={'forsvar':'Forsvarsutgifter 2025 – utstyr, drift og Ukraina','sykehus':'Sykehus og spesialisthelsetjenester i 2025','samferdsel':'Samferdsel 2025 – statens utgifter til vei og bane','bistand':'Norsk bistand i 2025 – postene i statsregnskapet','alderspensjon':'Alderspensjon i 2025 – folketrygdens utgifter','justis':'Politi og justis i 2025 – statens utgifter','merverdiavgift':'Hvor mye får staten i moms? Tall for 2025',
'sykepenger-uforetrygd':'Sykepenger og uføretrygd – hva kostet det i 2025?',
'rammetilskudd':'Rammetilskudd til kommuner og fylker i 2025',
'barnetrygd':'Barnetrygd og barnevern i 2025 – statens utgifter'}
facts={'forsvar':'Staten brukte {} på militært forsvar i 2025. Se fordelingen mellom drift, utstyrskjøp og militær støtte til Ukraina.',
'sykehus':'Staten brukte {} på spesialisthelsetjenester i 2025. Se hva helseregionene fikk og hvordan finansieringen var fordelt.',
'samferdsel':'Innenlands transport kostet staten {} i 2025. Sammenlign riksveier, jernbane, investeringer og vedlikehold.',
'bistand':'Staten bokførte {} under internasjonal bistand i 2025. Se hvor mye som gikk til Ukraina, humanitær hjelp og tiltak i Norge.',
'alderspensjon':'Folketrygden betalte ut {} i alderspensjon i 2025. Se fordelingen på grunnpensjon, tilleggspensjon og andre ytelser.',
'justis':'Justissektoren sto for {} i 2025. Se hvor mye som gikk til blant annet politiet, domstolene og kriminalomsorgen.',
'merverdiavgift':'Staten fikk inn {} i merverdiavgift i 2025. Se hva moms er, hvor høye satsene er og hva staten fikk inn måned for måned.',
'sykepenger-uforetrygd':'Folketrygden brukte {} på sykepenger, AAP og uføretrygd i 2025. Se hva hver ytelse kostet og utviklingen måned for måned.',
'rammetilskudd':'Staten brukte {} på kommunesektoren i 2025. Se rammetilskuddet til kommuner og fylkeskommuner og hva pengene består av.',
'barnetrygd':'Staten brukte {} på barn og familie i 2025. Se hvor mye som gikk til barnetrygd, barnevern, kontantstøtte og familievern.'}
def page(slug,title,desc,heading,body):
    url=f'{base}/{slug}.html'
    data={'@context':'https://schema.org','@type':'WebPage','url':url,'name':heading,'description':desc,'inLanguage':'nb-NO',
        'isPartOf':{'@type':'WebSite','url':base+'/','name':'Statsatlas'},'citation':db['sources']['report'],
        'breadcrumb':{'@type':'BreadcrumbList','itemListElement':[]}}
    crumbs=[('Statsatlas',base+'/'),('Temaer',base+'/temaer.html')]
    if slug!='temaer':crumbs.append((heading,url))
    for i,(name,u) in enumerate(crumbs):
        data['breadcrumb']['itemListElement'].append({'@type':'ListItem','name':name,'item':u,'position':i+1})
    scripts='<script defer src="/temasok.js"></script>' if slug=='temaer' else ''
    full=esc(title)+' | Statsatlas'
    metadata=f'''<!doctype html>
<html lang="nb">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#ffffff">
<title>{full}</title>
<meta name="description" content="{esc(desc)}">
<link rel="canonical" href="{url}">
<meta property="og:locale" content="nb_NO">
<meta property="og:site_name" content="Statsatlas">
<meta property="og:type" content="website">
<meta property="og:title" content="{full}">
<meta property="og:description" content="{esc(desc)}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{base}/stortinget.webp">
<meta property="og:image:alt" content="Stortinget">
<meta name="twitter:card" content="summary_large_image">
<meta name="referrer" content="strict-origin-when-cross-origin">
<script type="application/ld+json">{json.dumps(data,ensure_ascii=False)}</script>
<script src="/theme.js?v=2"></script><link rel="icon" href="/mark.svg" type="image/svg+xml">
<link rel="stylesheet" href="/style.css?v=2"><link rel="stylesheet" href="/atlas.css?v=2"><link rel="stylesheet" href="/tema.css?v=2"><link rel="stylesheet" href="/felles.css?v=2">
<script defer src="/samtykke.js?v=tema6"></script>{scripts}
</head>
<body class="topic-shell">
{head}<main id="main-content" class="shell topic-main">
{body}
</main>
{footer}
</body></html>
'''
    (root/(slug+'.html')).write_text(metadata)
def graph(posts):
    months=[sum(r[m+4] or 0 for p in posts for r in details.get(p['ch']+p['post'],[])) for m in range(12)]
    assert sum(months)==amt(posts)
    names='Januar Februar Mars April Mai Juni Juli August September Oktober November Desember'.split()
    lo,hi=min(0,min(months)),max(months)
    span=hi-lo
    zero=100*(-lo)/span
    fig=f'<figure class="month-chart"><figcaption>Bokført per måned</figcaption><small>Milliarder kroner i 2025</small><div aria-hidden="true" class="month-plot" style="--zero:{zero:.4f}%">'
    rows=''
    for v,name in zip(months,names):
        y=100*(min(v,0)-lo)/span
        cls='peak' if v==hi else 'neg' if v<0 else ''
        top=100*(max(v,0)-lo)/span
        pos=f'bottom:calc({top:.4f}% + 4px)' if v>=0 else f'top:calc({100-y:.4f}% + 3px)'
        fig+=f'<div class="column {cls}"><b style="bottom:{y:.4f}%;height:{100*abs(v)/span:.4f}%"></b><span style="{pos}">{bn(v)}</span><em>{name[:3].lower()}</em></div>'
        rows+=f'<tr><th scope="row">{name}</th><td>{money(Decimal(v)/100,2)} kr</td></tr>'
    neg=' Negative tall er markert i oransje.' if lo<0 else ''
    return fig+f'</div><small>Høyest i {names[months.index(hi)].lower()} med {bn(hi)} mrd. kr.{neg}</small><details><summary>Se alle månedsbeløp i kroner</summary><table aria-label="Månedstall for 2025"><tbody>{rows}</tbody></table></details></figure>'
def source(slug):
    src=''.join(f'<a href="{db["sources"][k]}">{title}</a>' for k,title in [('report','Statsrekneskapen 2025'),('fin','Finansdepartementets budsjettall'),('dfo','Månedsdata fra DFØ')])
    if slug in extra:src+=f'<a href="{extra[slug][0]}">{extra[slug][1]}</a>'
    return f'''<section class="sources"><h2>Om tallene</h2><p>Statsatlas bruker statsregnskapet for 2025 uten fondsoverføringer og lån. Tidspunktet for bokføring kan gi store utslag fra måned til måned. Beregningene bruker hele beløp før avrunding.</p>
<nav class="topic-links" aria-label="Kilder for tallene">{link("kilder","Metode og avgrensninger")}{src}</nav></section>'''
def topic_links(skip=''):
    return ''.join(link(t['slug'],labels.get(t['slug'],t['title'])) for t in topics if t['slug']!=skip)+link('folketrygden','Folketrygden')+link('oljeinntekter','Oljeinntekter')
def bars(v,maxv):return f'<span class="track" aria-hidden="true"><i style="width:{100*v/maxv:.4f}%"></i></span>'
def explain(t):
    if 'explain' not in t:return ''
    return '<div class="topic-grid">'+''.join(f'<section class="topic-section"><h2>{esc(x["heading"])}</h2><p>{esc(x["text"])}</p></section>' for x in t['explain'])+'</div>'
def single(t):
    slug,s,path=t['slug'],t['side'],t['path']
    ps=groups[s][tuple(path)]
    actual,orig,rev=[amt(ps,k) for k in ['amount','original','revised']]
    pct=money(Decimal(100*actual)/totals[s])
    link1,link2=deep(s,path),deep(s,path,True)
    diff=actual-orig
    desc=facts[slug].format(bn(actual)+' milliarder kroner')
    label=labels.get(slug,t['title'])
    title=esc(t['question'])
    main=f'''<nav aria-label="Brødsmuler" class="crumb"><a href="/">Statsatlas</a><span>›</span><a href="/temaer.html">Temaer</a><span>›</span><span>{label}</span></nav>
<section class="topic-lead"><div>
<h1>{title}</h1>
<p class="amount">{bn(actual)} <span>milliarder kroner</span></p>
<p class="portion">{pct} % av statens {sides[s].lower()} før fondsoverføringer og lån.</p>
<p>{esc(t["scope"])}</p>
<div class="topic-actions"><a href="{link1}">Se regnskapet <span aria-hidden="true">→</span></a><a href="{link2}">Prøv i eget budsjett</a></div>
</div>{graph(ps)}</section>'''
    top=sorted(ps,key=lambda p:-p['amount'])[:5]
    rows=''
    for p in top:
        url=deep(s,path+[p['ch'],p['post']])
        detail=esc(p['chapter'])+' · '+str(int(p['ch']))+' / '+p['post']
        rows+=f'<a class="topic-row" href="{url}"><strong>{esc(p["title"])}</strong><span class="sum">{fmt(amt([p]))} ↗</span><small>{detail}</small>{bars(amt([p]),amt([top[0]]))}</a>\n'
    action=f"Utforsk alle {len(ps)} postene" if len(ps)>1 else "Utforsk inntektene fra moms"
    desc_diff=f'{fmt(abs(diff))} {"mer" if diff>0 else "mindre"} enn Stortinget først la til grunn.'
    compare=f'''<aside class="topic-section compare"><h2>Budsjett og regnskap</h2>
<dl><div><dt>Opprinnelig budsjett</dt><dd>{fmt(orig)}</dd></div><div><dt>Endelig budsjett</dt><dd>{fmt(rev)}</dd></div><div><dt>Regnskap 2025</dt><dd>{fmt(actual)}</dd></div></dl>
<p>{desc_diff}</p><h2 class="explain">{more[slug]}</h2><p>{esc(t["caveat"])}</p></aside>'''
    main+=f'''<div class="topic-grid"><section class="topic-section">
<h2>{kicker[slug]}</h2><p>{esc(t["insight"])}</p>
<div class="topic-rows">{rows}</div><a class="more" href="{link1}">{action} →</a></section>{compare}</div>{explain(t)}
<section class="topic-related"><h2>Utforsk flere temaer</h2><nav class="topic-links" aria-label="Flere temaer">{topic_links(slug)}<a href="/temaer.html">Alle temaer →</a></nav></section>{source(slug)}'''
    page(slug,titles[slug],desc,t['question'],main)

def directory():
    total=sum(map(len,groups.values()))
    heading='Hva bruker staten penger på?'
    main=f'''<nav class="crumb" aria-label="Brødsmuler"><a href="/">Statsatlas</a><span>›</span><span>Temaer</span></nav>
<section class="topic-lead index"><div><h1>{heading}</h1>
<p>Se {len(groups['ut'])} utgiftsområder og {len(groups['inn'])} inntektskilder i statsregnskapet for 2025. Velg et tema for å se hvilke kapitler og poster som ligger bak beløpet.</p></div>
<nav aria-label="Fordypning" class="index-links">{topic_links()}</nav></section>
<div class="topic-filter" hidden><label for="temasok">Finn et tema</label><input type="search" id="temasok" placeholder="Prøv politi, sykepenger eller moms" autocomplete="off"><span id="treff" role="status"></span></div>
<nav aria-label="Gå til oversikt" class="topic-links jump"><a href="#ut">Utgifter ↓</a><a href="#inn">Inntekter ↓</a></nav>
<div class="directory topic-grid">'''
    bypath={tuple(t['path']):t for t in topics}
    for s in sides:
        main+=f'<section class="topic-section" id="{s}"><h2>{sides[s]} i 2025</h2><p>{bn(totals[s])} milliarder kroner</p><div class="topic-rows">'
        ranking=sorted(groups[s].items(),key=lambda x:-amt(x[1]))
        for path,ps in ranking:
            value=amt(ps)
            related=set(p['chapter'] for p in ps)
            if path in bypath:
                t=bypath[path]
                related.update([t['title'],t['question'],t['slug']])
            # Chapter names let e.g. "politi" return the justice sector.
            aliases=esc(' '.join(sorted(related | {p['title'] for p in ps if any(term in p['title'].lower() for term in ('ukraina','bompenger','bostøtte','studiestøtte','jernbane','foreldre','skole','barne','pensjon','vei','flyktning','arbeidsledighet','forsvar','lønn','trygd'))})))
            main+=f'<a class="topic-row" data-related="{aliases}" href="{deep(s,path)}"><small>{esc(path[0])}</small><strong>{esc(path[1])}</strong><span class="sum">{fmt(value)} ↗</span>{bars(value,amt(ranking[0][1]))}</a>\n'
        main+='</div></section>'
    main+='</div>'+source('temaer')
    page('temaer','Hva bruker staten penger på? Statsregnskapet 2025',f'Søk i {total} temaer og se hvor pengene kommer fra og hva staten bruker dem på. Utforsk forsvar, sykehus, pensjon, moms og mer i statsregnskapet for 2025.',heading,main)
def rows(items):
    """Rows of (label, note, øre, href), scaled to the largest amount."""
    big=max(x[2] for x in items)
    return '<div class="topic-rows">'+''.join(f'<a class="topic-row" href="{h}"><strong>{esc(a)}</strong><span class="sum">{fmt(v)} ↗</span><small>{esc(n)}</small>{bars(v,big)}</a>\n' for a,n,v,h in items)+'</div>'
def guide(slug,heading,body,links):
    """Replace the static text below the explorer, so it stays in step with the accounts."""
    f=root/(slug+'.html')
    text=f.read_text()
    new=f'<section class="sa-guide" id="reading-guide"><h2>{heading}</h2>\n{body}<nav aria-label="Utforsk mer">{links}</nav></section>'
    text,n=re.subn(r'<section class="sa-guide" id="reading-guide">.*?</section>',lambda m:new,text,flags=re.S)
    assert n==1
    f.write_text(text)
def oil():
    g=groups['inn']
    tax,sdfi,eq=[amt(g['Olje og gass',x]) for x in ('Petroleumsskatt og sokkelavgifter','Statens direkte eierandeler (SDØE)','Utbytte fra Equinor')]
    cost=amt(groups['ut']['Andre statsutgifter','Investeringer i petroleum (SDØE)'])
    gross=tax+sdfi+eq
    net=gross-cost
    r=lambda x:deep('inn',['Olje og gass',x])
    body=f'''<p>Staten satt igjen med {bn(net)} milliarder kroner fra olje og gass i 2025. Det er rundt {bn(Decimal(net)/365)} milliarder kroner hver dag. Inntektene var {bn(gross)} milliarder, og {bn(cost)} milliarder gikk til statens egne investeringer på sokkelen.</p>
{rows([('Skatt og avgifter fra oljeselskapene','Petroleumsskatt, CO₂-avgift og arealavgift',tax,r('Petroleumsskatt og sokkelavgifter')),('Statens egne andeler i olje- og gassfelt','Statens direkte økonomiske engasjement (SDØE)',sdfi,r('Statens direkte eierandeler (SDØE)')),('Utbytte fra Equinor','Statens andel av overskuddet selskapet deler ut',eq,r('Utbytte fra Equinor'))])}
<h2>Hvor blir det av oljepengene?</h2>
<p>Hele nettobeløpet går først inn i Oljefondet, som egentlig heter Statens pensjonsfond utland. Så henter staten penger ut igjen for å dekke underskuddet i statsbudsjettet. I 2025 ble 480,2 milliarder kroner hentet fra fondet. Det var altså 183,8 milliarder mindre enn det som ble satt inn.</p>
<h2>Er dette alt Norge tjener på olje og gass?</h2>
<p>Nei. Tallene viser hva staten får inn. Overskuddet til private eiere og lønningene i oljenæringen er ikke med. Beløpene er heller ikke det samme som Oljefondets avkastning, som kommer fra fondets investeringer i utlandet.</p>
<p>Kilde: <a href="{db['sources']['report']}">Statsrekneskapen 2025</a>.</p>'''
    guide('oljeinntekter','Hvor mye tjener staten på olje og gass?',body,link('merverdiavgift','Hvor mye får staten i moms?')+'<a href="/regnskap.html">Statsregnskapet 2025</a><a href="/lag-ditt-eget-statsbudsjett.html">Lag ditt eget statsbudsjett</a>'+link('kilder','Se kildene og metoden'))
def insurance():
    simple={'Alderspensjon':('Alderspensjon','Utbetalinger til alderspensjonister'),
     'Inntektssikring ved sykdom, arbeidsavklaring og uførhet':('Sykdom og uførhet','Sykepenger, arbeidsavklaringspenger og uføretrygd'),
     'Refusjon av helsetjenester':('Helsetjenester','Blant annet legehjelp og medisiner på blå resept'),
     'Foreldrepenger og bidragsforskott':('Foreldrepenger','Medregnet bidragsforskott'),
     'Arbeidsledighet og lønnsgaranti':('Dagpenger','Medregnet lønnsgaranti når arbeidsgiver går konkurs'),
     'Kompensasjon for merutgifter for nedsatt funksjonsevne mv.':('Hjelpemidler og stønader','Kompensasjon ved nedsatt funksjonsevne'),
     'Forsørgertap mv.':('Etterlatte','Forsørgertap mv.'),'Enslige forsørgere':('Enslige forsørgere','Stønader til enslig mor eller far')}
    parts={k[1]:amt(v) for k,v in groups['ut'].items() if k[0]=='Folketrygden'}
    assert set(parts)==set(simple)
    total=sum(parts.values())
    order=sorted(parts,key=lambda k:-parts[k])
    share=lambda k:money(Decimal(100*parts[k])/total,0)
    sick='Inntektssikring ved sykdom, arbeidsavklaring og uførhet'
    body=f'''<p>Folketrygden kostet {bn(total)} milliarder kroner i 2025. Det var {money(Decimal(100*total)/totals['ut'],0)} av hver 100 kroner staten brukte, før fondsoverføringer og lån. Av hver 100 kroner i folketrygden gikk {share('Alderspensjon')} til alderspensjon og {share(sick)} til sykdom og uførhet.</p>
{rows([(*simple[k],parts[k],deep('ut',['Folketrygden',k])) for k in order])}
<h2>Hva er folketrygden?</h2>
<p>Folketrygden er den felles forsikringen i Norge. Den gir deg penger å leve av når du blir gammel, syk, arbeidsledig eller får barn, og den dekker en del av utgiftene til lege og medisiner. NAV og Helfo betaler ut pengene.</p>
<h2>Hvem betaler?</h2>
<p>Arbeidsgiveravgiften ga staten {bn(amt(groups['inn']['Trygde- og arbeidsgiveravgift','Arbeidsgiveravgift']))} milliarder kroner i 2025, og trygdeavgiften, som trekkes av blant annet lønn og pensjon, ga {bn(amt(groups['inn']['Trygde- og arbeidsgiveravgift','Trygdeavgift']))} milliarder. Til sammen dekker de to avgiftene ikke hele regningen. Resten kommer fra statens andre inntekter.</p>'''
    guide('folketrygden','Hva går pengene i folketrygden til?',body,link('alderspensjon','Mer om alderspensjon')+link('sykepenger-uforetrygd','Mer om sykepenger og uføretrygd')+'<a href="/lag-ditt-eget-statsbudsjett.html">Lag ditt eget statsbudsjett</a>'+link('kilder','Se kildene og metoden'))
for t in topics:single(t)
oil()
insurance()
directory()
paths=['/','/kvittering.html','/regnskap.html','/statsbudsjettet-2026.html','/historikk.html','/lag-ditt-eget-statsbudsjett.html','/kommune.html','/kilder.html','/folketrygden.html','/oljeinntekter.html','/temaer.html']+['/'+t['slug']+'.html' for t in topics]
xml=ET.Element('urlset',xmlns='http://www.sitemaps.org/schemas/sitemap/0.9')
for item in paths:ET.SubElement(ET.SubElement(xml,'url'),'loc').text=base+item
ET.indent(xml)
(root/'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n'+ET.tostring(xml,encoding='unicode')+'\n')
