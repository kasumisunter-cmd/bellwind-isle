// npm run build creates an offline single-file game + dependency-free room host.
const fs=require('node:fs')
const path=require('node:path')
const zlib=require('node:zlib')
const esbuild=require('esbuild')
const root=path.resolve(__dirname,'..')
const read=file=>fs.readFileSync(path.join(root,file))
const text=file=>read(file).toString('utf8')
const write=(file,data)=>fs.writeFileSync(path.join(root,file),data)
const common={
  absWorkingDir:root,bundle:true,write:false,minify:true,legalComments:'inline',
  define:{__DEV__:'false'},nodePaths:(process.env.NODE_PATH||'').split(path.delimiter).filter(Boolean)
}
const client=esbuild.buildSync({...common,entryPoints:['src/main.js'],platform:'browser',target:'es2022',format:'iife'})
const server=esbuild.buildSync({...common,entryPoints:['src/server.js'],platform:'node',target:'node20',format:'cjs',minify:false})
const style=esbuild.transformSync(text('src/style.css'),{loader:'css',minify:true}).code
const payload=zlib.gzipSync(read('assets/island.glb'),{level:9}).toString('base64')
const html=text('src/index.html')
 .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+style+'</style>')
 .replace('<script src="game.js"></script>',()=>'<script type="application/octet-stream" id="cargo">'+payload+'</script>\n<script>'+client.outputFiles[0].text.replaceAll('</script','<\\/script')+'</script>')
write('index.html',html)
write('server.cjs',server.outputFiles[0].contents)
let legal=''
for(const mod of ['three','ws']){
 let dir=path.dirname(require.resolve(mod))
 while(!fs.existsSync(path.join(dir,'LICENSE'))&&path.dirname(dir)!==dir)dir=path.dirname(dir)
 legal+=mod+'\n'+fs.readFileSync(path.join(dir,'LICENSE'),'utf8')+'\n'
}
write('vendor/LICENSES.txt',legal)
console.log('Bellwind Isle | index.html',Buffer.byteLength(html),'bytes | server.cjs',server.outputFiles[0].contents.length,'bytes')

