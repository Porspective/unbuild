"""Build a link directory from iFixit's public English sitemaps. No page bodies."""
import json, re, sys, urllib.request
from collections import defaultdict
from pathlib import Path
from urllib.parse import unquote_plus
import xml.etree.ElementTree as ET

root = 'https://www.ifixit.com/'
def locations(file):
    if len(sys.argv) > 1:
        data = (Path(sys.argv[1])/file).read_bytes()
    else:
        url = root + ('' if file=='sitemap.xml' else 'sitemap/') + file
        with urllib.request.urlopen(url, timeout=60) as r:
            data = r.read(18_000_000)
    for elt in ET.fromstring(data).iter('{http://www.sitemaps.org/schemas/sitemap/0.9}loc'):
        if elt.text and elt.text.startswith(root):
            yield elt.text[len(root):]

def words(s):
    return ' '.join(re.findall(r'[a-z0-9]+',unquote_plus(s).lower()))

def valid(s):
    return 3<=len(s)<=210 and not re.search(r'[/#?\\]|%(?![0-9A-Fa-f]{2})',s) and not re.search(
        r'\b(gun|guns|firearm|pistol|revolver|rifle|shotgun|airsoft|airgun|paintball|glock|weapon|ammunition|crossbow|taser|sword|knife|grenade|explosive|bow and arrow|nerf|carbine|handgun|ar 15|ak 47)\b', words(s))

devices={}
guides={}
for part in locations('sitemap.xml'):
    if not re.fullmatch(r'sitemap/(?:wiki|guide)(?:_\d+)?\.xml',part):continue
    for item in locations(part.split('/')[1]):
        bits=item.split('/')
        if len(bits)==2 and bits[0]=='Device' and valid(bits[1]):
            k=words(bits[1])
            if len(k)>=3:devices[k]=bits[1]
        if len(bits)==3 and bits[0]=='Guide' and valid(bits[1]) and bits[2].isdigit():
            guides[bits[2]]=bits[1]

# Bind to the longest model name, never a partial substring of a variant.
rows=defaultdict(list)
for number,slug in guides.items():
    title=re.sub('^(?:disassembling|disassembly of|how to disassemble|opening|teardown of|repairing) ','',words(slug))
    prefix=title
    while prefix:
        if prefix in devices and (len(prefix.split())>=2 or len(prefix)>=5):
            tail=title[len(prefix):].strip()
            # Exclude peripherals and variants that happen to start with a console name.
            if re.match(r'^(?:s wireless|s controller|classic controller|nunchuk|dock |u |joy con|controller |remote )',tail):
                break
            if re.search(r'\bcontroller\b',tail) and not re.search(r'\bcontroller\b',prefix) and re.match(r'^(?:xbox|nintendo|playstation)',prefix):break
            if not re.match(r'^(?:pro|plus|max|ultra|fe|oled|slim|lite|mini|xl|se|edge|gen|generation|series|model|v\d+|\d+)(?: |$)',tail):
                rows[devices[prefix]].append(slug+'/'+number)
            break
        prefix=prefix.rpartition(' ')[0]

data=sorted([[slug,rows[slug]] for slug in devices.values()],key=lambda row:(-len(row[1]),row[0]))
total=sum(len(row[1]) for row in data)
print(len(data),'device pages,',total,'associated guides,',sum(bool(row[1])for row in data),'devices with a guide')
assert len(data)>20000 and total>20000
Path('assets/repair-links.json').write_text(json.dumps(data,separators=(',',':'))+'\n')
