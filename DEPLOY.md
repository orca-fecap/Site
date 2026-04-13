# Deploy no Netlify

## Passos para deploy:

1. **Instalar Netlify CLI**
```bash
npm install -g netlify-cli
```

2. **Fazer login no Netlify**
```bash
netlify login
```

3. **Build do projeto**
```bash
npm run build
```

4. **Deploy no Netlify**
```bash
netlify deploy --prod --dir=dist
```

## Configuração automática (recomendado)

Se preferir deploy automático com GitHub:

1. Conecte seu repositório GitHub ao Netlify
2. Configure as seguintes variáveis de ambiente no Netlify:
   - `NODE_ENV`: `production`
   - `SESSION_SECRET`: [gerar uma chave secreta]

3. Configure as build settings:
   - **Build command**: `npm run build`
   - **Publish directory**: `dist`

## Observações

- O projeto foi configurado para deploy estático no Netlify
- Funcionalidades que dependem de backend (login, admin) precisarão de funções serverless
- Arquivos estáticos foram copiados para `/dist`
- Redirects foram configurados para SPA routing
