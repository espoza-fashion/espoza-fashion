// Test snapshot only. No customer text, cookies or credentials beyond the storefront publishable key.
require('../store-config.js');
require('./source.js').snapshot().then(data=>process.stdout.write(JSON.stringify(data))).catch(e=>{console.error(e.message);process.exitCode=1});
