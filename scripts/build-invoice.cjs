// Run from the repository root with the invoice dependencies installed.
const fs=require("node:fs");
const icons="printer copy volume-2 volume-x globe rotate-ccw user-round shopping-bag share-2 download check chevron-down truck receipt-text circle-check".split(" ");
const assets=Object.fromEntries(icons.map(name=>[name,fs.readFileSync(require.resolve("lucide-static/icons/"+name+".svg"),"utf8").replace(/<!--[\s\S]*?-->/g,"")]));
require("esbuild").buildSync({entryPoints:["scripts/invoice-client.js"],bundle:true,minify:true,define:{ICONS:JSON.stringify(assets)},outfile:"invoice/app.js"});
