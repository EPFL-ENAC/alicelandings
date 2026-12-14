#!/bin/sh
# ./lighthouse.sh NAME URL
# Three desktop and three mobile Lighthouse runs. The reports go to ./lhp/ and
# one line for each run is printed. Three runs, because one run is noisy.
n=$1; u=$2; mkdir -p lhp
for r in 1 2 3; do
  npx -y lighthouse@13.7.0 $u --preset=desktop --only-categories=performance --output=json --output-path=lhp/$n-d$r.json --chrome-flags="--headless=new" --quiet >/dev/null 2>&1
  npx -y lighthouse@13.7.0 $u --only-categories=performance --output=json --output-path=lhp/$n-m$r.json --chrome-flags="--headless=new" --quiet >/dev/null 2>&1
done
for f in lhp/$n-*.json; do python3 -c "
import json
d=json.load(open('$f'));a=d['audits']
m=lambda k:(round(a[k]['numericValue']),round((a[k]['score'] or 0)*100))
print('$f','perf',round(d['categories']['performance']['score']*100),'FCP',m('first-contentful-paint'),'LCP',m('largest-contentful-paint'),'TBT',m('total-blocking-time'),'SI',m('speed-index'),'obsLCP',a['metrics']['details']['items'][0].get('observedLargestContentfulPaint'))"; done
