import base64,glob,pathlib
js=open(glob.glob('dist/assets/*.js')[0]).read(); css=open(glob.glob('dist/assets/*.css')[0]).read()
for f in pathlib.Path('public').iterdir():
    u='data:image/%s;base64,'%('png' if f.suffix=='.png' else 'jpeg')+base64.b64encode(f.read_bytes()).decode()
    js=js.replace('/'+f.name,u)
open('APERCU.html','w').write('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Be.Needa</title><style>'+css+'</style><div id="root"></div><script type="module">'+js.replace('</script','<\\/script')+'</script>')
