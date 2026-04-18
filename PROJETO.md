# ORCA - Observatório de Reflexão, Crítica e Análise (FECAP)

## Descrição do Projeto

O ORCA é uma plataforma web completa desenvolvida para o Observatório de Reflexão, Crítica e Análise da FECAP. Trata-se de um sistema de publicação e gestão de conteúdo acadêmico que permite a criação, edição, aprovação e publicação de diversos tipos de materiais editoriais, com foco em pesquisa e análise crítica nas áreas de economia, finanças e políticas públicas.

## Arquitetura e Tecnologias

### Stack Tecnológico
- **Backend**: Node.js com Express.js
- **Banco de Dados**: SQLite3 com better-sqlite3
- **Frontend**: HTML5, CSS3, JavaScript Vanilla
- **Sessões**: express-session com armazenamento SQLite
- **Autenticação**: bcryptjs para hash de senhas
- **Uploads**: multer para gerenciamento de arquivos
- **Email**: nodemailer para notificações
- **Sanitização**: sanitize-html para segurança de conteúdo

### Estrutura do Projeto

```
orca-site/
|-- client/                 # Frontend da aplicação
|   |-- assets/            # Imagens, logos e recursos estáticos
|   |-- css/               # Folhas de estilo
|   |-- js/                # Scripts JavaScript
|   |-- admin.html         # Painel administrativo
|   |-- editor.html        # Editor de publicações
|   |-- index.html         # Página principal
|   |-- login.html         # Página de login
|   |-- membros.html       # Página de membros
|   |-- publicacoes.html   # Página de publicações
|   |-- sobre-nos.html     # Página sobre o projeto
|
|-- database/              # Banco de dados
|   |-- schema.sql         # Estrutura das tabelas
|
|-- server/                # Backend da aplicação
|   |-- config/           # Configurações do banco
|   |-- controllers/      # Lógica de negócio
|   |-- middleware/       # Middlewares personalizados
|   |-- routes/           # Rotas da API
|   |-- index.js          # Ponto de entrada do servidor
|
|-- uploads/              # Arquivos enviados (PDFs, imagens)
|-- package.json          # Dependências e scripts
|-- .gitignore           # Arquivos ignorados pelo Git
```

## Funcionalidades Principais

### 1. Sistema de Autenticação
- Login de usuários com roles (autor/admin)
- Sessões seguras com timeout de 30 minutos
- Hash de senhas com bcryptjs
- Recuperação de senha por email

### 2. Gestão de Publicações
- **Tipos Editoriais**:
  - Visualização de Dados
  - Texto Acadêmico
  - Relatório
  - Revisão e Síntese de Literatura
  - Produto de Divulgação Científica
  - Compilação e Documentação de Processos
  - Nota Técnica

- **Áreas Temáticas**:
  - Economia e Finanças
  - Economia Internacional e Relações Exteriores
  - Saúde Pública
  - Trabalho e Emprego
  - Política, Administração Pública e Transparência
  - Infraestrutura, Transportes e Tecnologia
  - Sociedade, Consumo e Inovação

- **Fluxo de Publicação**:
  - Rascunho -> Enviado -> Aprovado/Rejeitado -> Publicado
  - Sistema de aprovação com tokens
  - Comentários de rejeição
  - Controle de visualizações

### 3. Sistema de Membros
- Cadastro de membros com informações completas
- Foto, curso, áreas de atuação
- Cargos de produção e gestão
- Redes sociais
- Ordenação customizável

### 4. Editor de Conteúdo
- Editor HTML para criação de publicações
- Upload de PDFs e imagens
- Preview em tempo real
- Suporte para resumo e press release

### 5. Painel Administrativo
- Gestão de usuários
- Aprovação de publicações
- Logs do sistema
- Estatísticas e métricas

## Banco de Dados

### Tabelas Principais

1. **usuarios**: Gestão de usuários e autenticação
2. **publicacoes**: Armazenamento de todas as publicações
3. **membros**: Informações dos membros do observatório
4. **imagens**: Arquivos de imagem vinculados às publicações
5. **logs**: Registro de ações do sistema

### Características
- SQLite com modo WAL para melhor performance
- Chaves estrangeiras habilitadas
- Triggers automáticos para timestamps
- Índices otimizados para consultas frequentes

## Segurança

### Implementações
- Sanitização de HTML para prevenção de XSS
- Hash de senhas com salt
- Sessões com httpOnly e secure (produção)
- Validação de entrada de dados
- CSRF protection implícito via sessões
- Controle de acesso baseado em roles

### Recomendações de Produção
- Trocar secret de sessão
- Configurar variáveis de ambiente
- Habilitar HTTPS
- Configurar rate limiting
- Implementar backup regular do banco

## Rotas da API

### Autenticação
- `POST /api/auth/login` - Login de usuários
- `POST /api/auth/logout` - Logout
- `POST /api/auth/recover` - Recuperação de senha

### Publicações
- `GET /api/posts` - Listar publicações
- `GET /api/posts/:id` - Obter publicação específica
- `POST /api/posts` - Criar nova publicação
- `PUT /api/posts/:id` - Atualizar publicação
- `DELETE /api/posts/:id` - Excluir publicação

### Membros
- `GET /api/members` - Listar membros
- `POST /api/members` - Criar membro
- `PUT /api/members/:id` - Atualizar membro
- `DELETE /api/members/:id` - Excluir membro

### Admin
- `GET /api/admin/stats` - Estatísticas do sistema
- `GET /api/admin/logs` - Logs do sistema
- `PUT /api/admin/users/:id/approve` - Aprovar usuário

## Instalação e Configuração

### Pré-requisitos
- Node.js 16+
- npm ou yarn

### Passos para Instalação

1. **Clonar o repositório**
   ```bash
   git clone <repositorio>
   cd orca-site
   ```

2. **Instalar dependências**
   ```bash
   npm install
   ```

3. **Configurar variáveis de ambiente**
   ```bash
   cp .env.example .env
   # Editar .env com as configurações
   ```

4. **Iniciar o servidor**
   ```bash
   npm run dev    # Desenvolvimento
   npm start      # Produção
   ```

5. **Acessar a aplicação**
   - URL: http://localhost:3000
   - Admin: admin / orca@2025 (trocar em produção)

## Scripts Disponíveis

- `npm start` - Inicia servidor em modo produção
- `npm run dev` - Inicia servidor com nodemon (desenvolvimento)

## Considerações Técnicas

### Performance
- Uso de SQLite com modo WAL para concorrência
- Cache de sessões em banco
- Arquivos estáticos servidos pelo Express
- Otimização de queries com índices

### Escalabilidade
- Arquitetura modular para fácil expansão
- Separação clara entre frontend e backend
- Sistema de rotas organizado
- Controllers reutilizáveis

### Manutenibilidade
- Código comentado e documentado
- Estrutura de pastas lógica
- Padrões de nomenclatura consistentes
- Logs detalhados para debugging

## Próximos Passos

### Melhorias Planejadas
- Implementar sistema de cache Redis
- Adicionar testes automatizados
- Criar pipeline de CI/CD
- Implementar busca avançada
- Adicionar analytics de usuário
- Sistema de notificações em tempo real

### Possíveis Extensões
- API REST completa para integração
- Sistema de comentários nas publicações
- Integração com redes sociais
- Versão mobile app
- Sistema de newsletters
- Dashboard analítico avançado

## Licença e Contribuição

Este projeto é desenvolvido para a FECAP e está sob licença institucional. Contribuições devem seguir os padrões de código estabelecidos e passar por revisão antes do merge.

---

**Última atualização**: Abril 2026  
**Versão**: 1.0.0  
**Desenvolvido por**: Equipe ORCA - FECAP
