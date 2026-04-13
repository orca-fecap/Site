const fs = require('fs');
const path = require('path');

// Criar diretório dist
const distPath = path.join(__dirname, '../dist');
if (fs.existsSync(distPath)) {
  fs.rmSync(distPath, { recursive: true });
}
fs.mkdirSync(distPath, { recursive: true });

// Copiar arquivos estáticos do client para dist
function copyDirectory(src, dest) {
  if (!fs.existsSync(dest)) {
    fs.mkdirSync(dest, { recursive: true });
  }
  
  const entries = fs.readdirSync(src, { withFileTypes: true });
  
  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    
    if (entry.isDirectory()) {
      copyDirectory(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

// Copiar pasta client para dist
const clientPath = path.join(__dirname, '../client');
copyDirectory(clientPath, distPath);

// Criar arquivo _redirects para Netlify
const redirectsContent = `/*    /index.html   200
`;
fs.writeFileSync(path.join(distPath, '_redirects'), redirectsContent);

// Criar arquivo netlify/functions (placeholder para funções serverless)
const functionsPath = path.join(__dirname, '../netlify/functions');
fs.mkdirSync(functionsPath, { recursive: true });

console.log('Build concluído! Arquivos estáticos gerados em /dist');
