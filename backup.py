# Saves admin data and every photo into the current folder. Run it in your private backup folder.
import getpass, json, os, urllib.request
os.umask(0o077)
W='https://pixelpro-auto-desk.acouvex-ai.workers.dev'
pw=getpass.getpass('Admin password: ')
def get(path):
    h={'User-Agent':'autodesk-backup','x-admin':pw}
    return urllib.request.urlopen(urllib.request.Request(W+path, headers=h)).read()
raw=get('/api/admin/data')
open('admin-data.json','wb').write(raw)
cars=json.loads(raw.decode())['cars']
n=0
for c in cars:
    for i in c['images']:
        open('photo-%s.jpg' % i,'wb').write(get('/photo/%s' % i))
        n+=1
print(len(cars),'cars,',n,'photos saved')
