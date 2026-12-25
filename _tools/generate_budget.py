"""Bygg budsjett-2026.json og statsbudsjettet-2026.html fra _tools/budsjett-2026.txt.
Summene kontrolleres mot Stortingets og Finansdepartementets tall. Bygger også resten av siden, så dette er det eneste som må kjøres."""
from collections import Counter,defaultdict
from pathlib import Path
import json,re

root=Path(__file__).resolve().parent.parent
YEAR=2026
# Kontrolltall i 1000 kroner: Stortingets saldering og tabell 1.4 i Prop. 28 S (2026–2027).
TOTAL=2965172156
INCOME,EXPENSES=2274844000,2174062000+36100000

# Navn på poster og kapitler som er nye i 2026.
CHAPTERS={'1534':('Erstatningslokaler for departementene','1533'),'1135':('Veterinærinstituttet','1136'),'0901':('Havbunns- og kystkartlegging','0905'),'0165':('Norfund','0162'),'1750':('Militær støtte til Ukraina','1700'),'2652':('Et enklere Nav - forsøk med aktivitetspenger for unge','2651'),
 '4358':('Norske tog AS','4354'),'4428':('Midlertidig energitilskuddsordning til næringslivet','4420'),'5641':('Renter fra Norske tog AS','5613')}
TITLES={'0051.21':'Spesielle driftsutgifter','0150.72':'FNs høykommissær for flyktninger (UNHCR)','0165.70':'Risikokapital utviklingsmandatet','0165.71':'Risikokapital Klimainvesteringsfondet','0165.72':'Risikokapital Ukraina-fondet','0165.73':'Bedriftsstøtte og selskapsutvikling','0165.90':'Grunnfondskapital utviklingsmandatet','0165.91':'Kapitalpåfylling Klimainvesteringsfondet','0165.92':'Kapitalpåfylling Ukraina-fondet',
'0225.62':'Gratis halvdagsplass SFO 4. klasse i levekårsutsatte områder','0229.70':'Tilskudd til minne- og læringsbesøk på Utøya','0273.70':'Infrastruktur for tungregning','0440.21':'Spesielle driftsutgifter - forskning og utvikling','0466.70':'Juridisk bistand','0470.70':'Juridisk bistand','0590.63':'FutureBuilt','0634.75':'Varig lønnstilskudd','0647.70':'Kompensasjonsutbetalinger til oljepionerene','0701.74':'Rammefinansiering av fellestjenester levert av Norsk helsenett','0760.72':'Aldersvennlige boliger','0846.63':'Tverrsektorielt tilskudd til forebyggende tiltak for barn og unge',
'0901.21':'Spesielle driftsutgifter - Mareano-programmet','0901.22':'Spesielle driftsutgifter - kystkartlegging','0928.70':'Tilskudd til samarbeidsprosjekter','0951.72':'Tilskudd til opprydding kulldrift','0951.90':'Lån','0951.96':'Aksjekapital',
'1135.50':'Kunnskapsutvikling, formidling og beredskap','1142.61':'Tilskudd til skrantesykeprøver fra fallvilt','1142.83':'Tiltak for sameksistens mellom reindrift og jordbruk','1149.60':'Flaskehalsprosjekter for veier for skogbruket','1320.32':'Fellesprosjektet Vossebanen/E16 Arna-Stanghelle','1320.68':'Tilskudd for Tretten bru','1330.62':'Tilskudd til kollektivtransport','1429.78':'Tilskudd til besøkssentre for verdensarv','1471.22':'Drift av forskningsinfrastruktur','1471.23':'Eksterne prosjekter','1500.72':'Grunnbevilgning forskningsinstitutter','1512.01':'Driftsutgifter','1515.22':'Større IKT-/digitaliseringsprosjekter','1534.01':'Driftsutgifter','1540.28':'KI Norge','1600.72':'Norsk Regnskapsstiftelse - utvikling av standarder','1750.21':'Spesielle driftsutgifter','1750.79':'Tilskudd til militær støtte for Ukraina','1800.60':'Utsira kommune - havvindutvikling','2652.70':'Forsøk med aktivitetspenger for unge',
'5312.02':'Gebyr husleietvister','5325.52':'Tilbakeføring av tapsavsetning til låneordning for lav- og nullutslippsskip','5325.53':'Tilbakeføring av ubrukte tiltaksmidler','5325.54':'Tilbakeføring av tapsavsetning til Grønn industrifinansiering','5460.85':'Inntekter fra avviklede midlertidige ordninger','3285.50':'Avvikling av Forskningsrådets eiendomsfond','3910.05':'Kystradiotjenesten','4358.85':'Gebyrer','4428.51':'Tilbakeføring av bevilgninger til midlertidig energitilskuddsordning til næringslivet','4471.22':'Inntekter fra forskningsinfrastruktur','4471.23':'Eksterne forskningsprosjekter','5641.80':'Renter'}

def budget():
    out=defaultdict(int)
    for line in (root/'_tools/budsjett-2026.txt').read_text().splitlines():
        if line.startswith('#') or not line.strip():continue
        ch,rest=line.split(':');rest,_,total=rest.partition('=');t=rest.split();ch=ch.zfill(4)
        values=[int(v) for v in t[1::2]]
        if total:assert sum(values)==int(total),ch
        for p,v in zip(t[::2],values):out[ch,p.split('.')[0].zfill(2)]+=v
    return out

def build():
    b=budget();old=json.loads((root/'accounts.json').read_text())['posts']
    known={(p['ch'],p['post']):p for p in old};bych=defaultdict(list)
    for p in old:bych[p['ch']].append(p)
    rows=[]
    for ch,post in sorted(set(b)|set(known)):
        p=known.get((ch,post));key=ch+'.'+post
        if p:row={k:p[k] for k in ('ch','chapter','post','title','side','scope','group','sub')}
        else:
            name,like=CHAPTERS.get(ch,(None,ch))
            peers=[x for x in bych[like] if x['scope']=='ordinary'] or bych[like]
            assert peers,(key,'mangler plassering')
            group,sub=Counter((x['group'],x['sub']) for x in peers).most_common(1)[0][0]
            row={'ch':ch,'chapter':name or bych[ch][0]['chapter'],'post':post,'title':TITLES[key],'side':'ut' if ch<'3000' else 'inn','scope':'finance' if int(post)>=90 else 'ordinary','group':group,'sub':sub}
            if row['scope']=='finance':
                f=next(x for x in old if x['side']==row['side'] and x['scope']=='finance');row['group'],row['sub']=f['group'],f['sub']
        row.update(budget2026=b.get((ch,post),0)*1000,budget2025=round(p['original'] or 0) if p else 0,account2025=round(p['amount'] or 0) if p else 0)
        if row['budget2026'] or row['budget2025'] or row['account2025']:rows.append(row)
    s=lambda side,scopes:sum(r['budget2026'] for r in rows if r['side']==side and r['scope'] in scopes)//1000
    every=('ordinary','fund','finance')
    assert s('ut',every)==s('inn',every)==TOTAL
    assert abs(s('inn',['ordinary'])-INCOME)<1000 and abs(s('ut',['ordinary'])-EXPENSES)<1000,(s('inn',['ordinary']),s('ut',['ordinary']))
    return rows

if __name__=='__main__':
    rows=build()
    data={'year':YEAR,'version':'Saldert budsjett 2026, ferdigbehandlet i Stortinget 22. desember 2025','unit':'kroner',
     'source':'https://www.stortinget.no/globalassets/pdf/budsjettsiden/statsbudsjettet-2026/saldert-budsjett-2026.pdf','posts':rows}
    (root/'budsjett-2026.json').write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')))
    print(len(rows),'poster kontrollert')
    out=root/'statsbudsjettet-2026.html'
    out.touch() # Forsiden og menyen lenker hit bare når filen finnes.
    import generate_front as front
    from budget_page import page
    out.write_text(page(rows,front))
    import generate_historikk
    generate_historikk.build()
    front.meny.run()
