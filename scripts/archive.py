"""Build a reviewable Massachusetts snapshot from public records. No personal inputs."""
import json,re,html,os,sys,subprocess,datetime,pathlib
P=pathlib.Path
def source(name,url):
    if 'CACHE' in os.environ:
        return (P(os.environ['CACHE'])/name).read_text()
    return subprocess.check_output(['curl','--max-time','60','--max-filesize','5000000','-fsSL',url],text=True)
def get(n,url):return json.loads(source(n,url))
def clean(s):return ' '.join(html.unescape(re.sub('<[^>]*>',' ',s)).split())
def roster(chamber):
    page=source(chamber.lower(),'https://malegislature.gov/Legislators/Members/'+chamber)
    members=[]
    for tr in re.findall('<tr[^>]*>(.*?)</tr>',page,re.S):
        fields=[clean(x) for x in re.findall('<td[^>]*>(.*?)</td>',tr,re.S)]
        code=re.search('/Legislators/Profile/([a-zA-Z0-9_][-a-zA-Z0-9_%]+)"',tr)
        if code and len(fields)>4:
            members.append(dict(chamber=chamber,id=code[1],name=' '.join(fields[2:4]),district=fields[4]))
    if not (len(members)==len(set(x['id'] for x in members)) and len(members)>=(150 if chamber=='House' else 36)):raise ValueError(chamber)
    return members
def city():
    page=source('boston','https://www.boston.gov/departments/city-council')
    rows=[]
    for a in re.findall('<a href="/departments/city-council/[^"]+" class="cdp-l .*?</a>',page,re.S):
        title=clean(a).split(' City Council')
        rows.append(dict(name=title[0],seat=title[-1].split(', ')[-1],url='https://www.boston.gov'+a.split('"')[1]))
    if len(rows)!=13:raise ValueError('Boston')
    return rows
def money(year):
    raw=get('fec'+(str(year) if year!=2024 else ''),f'https://api.open.fec.gov/v1/candidates/totals/?api_key=DEMO_KEY&state=MA&office=H&election_year={year}&per_page=100')
    if raw['pagination']['pages']!=1:raise ValueError('FEC pagination')
    return {p['candidate_id']:dict(year=year,start=p['coverage_start_date'],end=p['coverage_end_date'],receipts=p['receipts'],spent=p['disbursements'],cash=float(p['cash_on_hand_end_period']),individual=p['individual_itemized_contributions'],committees=p['other_political_committee_contributions']) for p in raw['results'] if p['cycle']==year and p.get('cash_on_hand_end_period') is not None}
def legislation(id,kind):
    suffix=kind.lower()
    key=id+'-'+suffix if id!='P000617' else ('bills' if kind=='Sponsored' else 'cobills')
    raw=get(key,f'https://api.congress.gov/v3/member/{id}/{suffix}-legislation?api_key=DEMO_KEY&format=json&limit=250')
    if raw['request']['bioguideId'].upper()!=id:raise ValueError(id)
    result=[]
    for b in raw[suffix+'Legislation']:
        if not b.get('type') or not b.get('title'):continue
        if not re.fullmatch('HR|HRES|HCONRES|HJRES',b['type']):raise ValueError(b['type'])
        result.append(dict(kind=kind,congress=int(b['congress']),code=b['type'],number=int(b['number']),title=b['title'],date=b['introducedDate'],action=b['latestAction']['text'],updated=b['latestAction']['actionDate']))
        if len(result)==25:break
    return result
base='https://unitedstates.github.io/congress-legislators/'
ma=roster('House')+roster('Senate')
council=city()
fec=[money(y) for y in (2020,2022,2024)]
hud=[dict(year=p['fiscal_year'],resources=p['agency_budgetary_resources'],obligations=p['agency_total_obligated'],outlays=p['agency_total_outlayed']) for p in get('hud','https://api.usaspending.gov/api/v2/agency/086/budgetary_resources/')['agency_data_by_year'] if 2020<=p['fiscal_year']<=2025]
people=get('us',base+'legislators-current.json')
comm=get('committees',base+'committees-current.json')
members=get('mem',base+'committee-membership-current.json')
delegation=[]
for p in people:
    id=p['id']['bioguide']
    if p['terms'][-1]['state']!='MA':continue
    if p['terms'][-1]['type']=='sen':continue
    code=next(f for f in p['id']['fec'] if f.startswith('H'))
    row=dict(id=id,fec=code,office=p['terms'][-1]['url'],terms=[dict(start=t['start'],end=t['end'],district=t['district']) for t in p['terms'] if t['type']=='rep'],committees=[dict(name=c['name'],url=c.get('url',base+'committees-current.json')) for c in comm if any(m['bioguide']==id for m in members.get(c['thomas_id'],[]))],cycles=[f[code] for f in fec if code in f])
    row['measures']=legislation(id,'Sponsored')+legislation(id,'Cosponsored')
    delegation.append(row)
if len(delegation)!=9 or len(hud)!=6:raise ValueError('scope')
bundle=dict(retrieved=datetime.date.today().isoformat(),ma=ma,council=council,hud=hud,delegation=delegation)
print(len(ma),ma[0],council[0],[(x['id'],len(x['cycles']),len(x['measures'])) for x in delegation])
P('data/review.json').write_text(json.dumps(bundle,ensure_ascii=False,indent=2)+'\n')
