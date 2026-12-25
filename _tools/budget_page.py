"""Teksten og tabellene på statsbudsjettet-2026.html. Brukes av generate_budget.py."""
from collections import defaultdict
from html import escape as esc

COLUMNS=('budget2026','budget2025','account2025')
SOURCES=[('https://www.stortinget.no/globalassets/pdf/budsjettsiden/statsbudsjettet-2026/saldert-budsjett-2026.pdf','Saldert budsjett 2026 (Stortinget)'),
 ('https://stortinget.no/no/Saker-og-publikasjoner/Vedtak/Vedtak/Sak/?p=104917','Vedtak om statens inntekter 2026 (Stortinget)'),
 ('https://www.regjeringen.no/no/dokumenter/prop.-28-s-20262027/id3194960/?ch=1','Ny saldering 2026, forslag (Finansdepartementet)'),
 ('https://www.stortinget.no/no/Saker-og-publikasjoner/Saker/Sak/?p=200560','Ny saldering 2026, behandlingen i Stortinget')]
# Prop. 28 S (2026–2027), tabell 1.4, mill. kroner. Utgifter er summen av B.1 og B.2.
REVISED={'inn':2550296e6,'ut':(2197670+33600)*1e6}
NAMES={'inn':'Inntekter','ut':'Utgifter'}

def bn(v):return f'{v/1e9:,.1f}'.replace(',','\u00a0').replace('.',',').replace('-','−')
def signed(v):
    t=bn(v)
    return '0,0' if t in ('0,0','−0,0') else ('+' if v>0 else '')+t

def page(rows,front):
    ordinary=[r for r in rows if r['scope']=='ordinary']
    total=lambda rs:[sum(r[c] for r in rs) for c in COLUMNS]
    tree={s:defaultdict(lambda:defaultdict(list)) for s in NAMES}
    for r in ordinary:tree[r['side']][r['group']][r['sub']].append(r)
    totals={s:total([r for r in ordinary if r['side']==s]) for s in NAMES}

    def cells(v):return f'<span class="b-now">{bn(v[0])}</span><span class="b-then">{bn(v[1])}</span><span class="b-diff">{signed(v[0]-v[1])}</span><span class="b-book">{bn(v[2])}</span>'
    def section(side):
        groups=sorted(((g,total([r for rs in subs.values() for r in rs]),subs) for g,subs in tree[side].items()),key=lambda x:-x[1][0])
        top=groups[0][1][0];html=''
        for g,v,subs in groups:
            inner=''
            for name,rs in sorted(subs.items(),key=lambda x:-total(x[1])[0]):
                inner+=f'<details class="b-sub" data-side="{side}" data-group="{esc(g)}" data-sub="{esc(name)}"><summary class="b-row"><span class="b-name">{esc(name)}</span>{cells(total(rs))}</summary><div class="b-posts"></div></details>'
            html+=f'<details class="b-group"><summary class="b-row"><span class="b-name">{esc(g)}<i style="width:{100*v[0]/top:.2f}%"></i></span>{cells(v)}</summary>{inner}</details>'
        head='<div class="b-row b-head"><span class="b-name">Milliarder kroner</span><span class="b-now">Budsjett 2026</span><span class="b-then">Budsjett 2025</span><span class="b-diff">Endring</span><span class="b-book">Regnskap 2025</span></div>'
        return f'<section class="b-side" id="{side}" aria-label="{NAMES[side]}">{head}<div class="b-row b-sum"><span class="b-name">Alle {NAMES[side].lower()}</span>{cells(totals[side])}</div>{html}</section>'

    def changes(side):
        found=sorted(((total(rs),name) for subs in tree[side].values() for name,rs in subs.items()),key=lambda x:x[0][0]-x[0][1])
        up=[x for x in reversed(found[-5:])];down=found[:3]
        biggest=max(abs(v[0]-v[1]) for v,_ in up+down)
        def line(v,name):
            d=v[0]-v[1]
            return f'<li><span>{esc(name)}</span><b>{signed(d)}</b><i class="{"up" if d>0 else "down"}" style="width:{100*abs(d)/biggest:.1f}%"></i></li>'
        return f'<div><h3>{NAMES[side]}</h3><ul>{"".join(line(*x) for x in up+down)}</ul></div>'

    i,u=totals['inn'],totals['ut']
    def figures(name,inn,ut,cls=''):
        return f'<tr{cls}><th scope="row">{name}</th><td>{bn(inn)}</td><td>{bn(ut)}</td><td>{signed(inn-ut)}</td></tr>'
    ukraine=total([r for r in ordinary if r['ch']=='1750' or r['ch']+r['post']=='170079'])
    title='Statsbudsjettet 2026 – alle inntekter og utgifter | Statsatlas'
    desc=f'Staten planla å bruke {bn(u[0])} milliarder kroner i 2026. Se hvert område og hver post, sammenlignet med budsjettet og regnskapet for 2025.'
    body=f'''<main id="main-content" class="b-page" tabindex="-1">
<section class="b-hero"><div class="shell"><h1>Statsbudsjettet 2026</h1>
<p>Staten planla å bruke <strong>{bn(u[0])} milliarder kroner</strong> i 2026. Dette er budsjettet Stortinget ble ferdig med 22. desember 2025.</p>
<p>Tallene er en plan. Regnskapet, som viser hva som faktisk ble brukt, finnes foreløpig bare til og med 2025.</p>
<a class="knapp" href="/regnskap.html">Se regnskapet for 2025</a></div></section>
<div class="shell b-body">
<section><h2>Budsjett og regnskap</h2>
<table class="b-key"><thead><tr><th scope="col">Milliarder kroner</th><th scope="col">Inntekter</th><th scope="col">Utgifter</th><th scope="col">Balanse</th></tr></thead>
<tbody>{figures('Budsjett 2026',i[0],u[0],' class="now"')}{figures('Oppdatert anslag 2026',REVISED['inn'],REVISED['ut'])}{figures('Budsjett 2025',i[1],u[1])}{figures('Regnskap 2025',i[2],u[2])}</tbody></table>
<p class="b-note">Før lån og overføringer til og fra Oljefondet. Oljeinntektene er regnet med. Det oppdaterte anslaget er regjeringens forslag fra 27. november 2026. Stortinget vedtok det i desember med enkelte endringer, som ikke er med her.</p></section>
<section><div class="b-top"><h2>Hele budsjettet</h2>
<div class="knapperad" id="b-sides" role="group" aria-label="Velg inntekter eller utgifter" hidden><button type="button" data-side="ut" aria-pressed="true">Utgifter</button><button type="button" data-side="inn" aria-pressed="false">Inntekter</button></div>
<label class="b-find" id="b-find" hidden><span class="sr-only">Søk i budsjettet</span><input class="felt" type="search" placeholder="Søk, for eksempel politi" autocomplete="off"></label></div>
<p class="b-note" id="b-status" role="status">Trykk på en rad for å se hva den består av.</p>
<div id="b-results" hidden></div>
<div id="b-tree">{section('ut')}{section('inn')}</div></section>
<section><h2>Størst endring fra budsjettet for 2025</h2>
<p class="b-text">Den militære støtten til Ukraina gikk fra {bn(ukraine[1])} til {bn(ukraine[0])} milliarder kroner. Det er hovedgrunnen til at forsvarsbudsjettet økte så mye. Tallene er i milliarder kroner og ikke justert for prisvekst.</p>
<div class="b-changes">{changes('ut')}{changes('inn')}</div></section>
<section class="b-about"><h2>Slik er tallene hentet</h2>
<p>Vi bruker det salderte budsjettet, som er den endelige versjonen Stortinget vedtok før året startet. Budsjettet for 2025 er samme versjon, året før. Postene er fordelt på de samme områdene som i regnskapet, og summene er kontrollert mot Stortingets og Finansdepartementets tall. Noen poster har fått nytt nummer eller flyttet kapittel, og ser derfor nye ut.</p>
<p class="sources">{"".join(f'<a href="{l}">{t}</a>' for l,t in SOURCES)}</p></section>
</div></main>'''
    schema={'@context':'https://schema.org','@type':'WebPage','url':front.base+'/statsbudsjettet-2026.html','name':'Statsbudsjettet 2026','description':desc,'inLanguage':'nb-NO','isPartOf':{'@type':'WebSite','url':front.base+'/','name':'Statsatlas'},'citation':SOURCES[0][0]}
    html=front.shell('/statsbudsjettet-2026.html',title,desc,schema,'<script defer src="/budsjett.js"></script>',body)
    return html.replace('</head>','<link rel="stylesheet" href="/budsjett.css">\n</head>')
