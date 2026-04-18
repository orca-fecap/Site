const Datastore = require('nedb');
const path = require('path');

const DB_PATH = path.join(__dirname, '../../database');

// Criar instâncias das coleções
const usuarios = new Datastore({ filename: path.join(DB_PATH, 'usuarios.db'), autoload: true });
const publicacoes = new Datastore({ filename: path.join(DB_PATH, 'publicacoes.db'), autoload: true });
const membros = new Datastore({ filename: path.join(DB_PATH, 'membros.db'), autoload: true });
const imagens = new Datastore({ filename: path.join(DB_PATH, 'imagens.db'), autoload: true });
const logs = new Datastore({ filename: path.join(DB_PATH, 'logs.db'), autoload: true });

// Criar índices
usuarios.ensureIndex({ fieldName: 'username', unique: true });
usuarios.ensureIndex({ fieldName: 'email', unique: true });
publicacoes.ensureIndex({ fieldName: 'slug', unique: true });

function getDb() {
  return {
    usuarios,
    publicacoes,
    membros,
    imagens,
    logs,
    
    // Método prepare para compatibilidade com código existente
    prepare: function(query) {
      return {
        get: () => {
          // Implementação básica para queries simples
          if (query.includes("SELECT id FROM usuarios WHERE username = 'admin'")) {
            return usuarios.findOne({ username: 'admin' });
          }
          return null;
        },
        run: (params) => {
          // Implementação básica para inserts
          if (query.includes('INSERT INTO usuarios')) {
            const user = {
              username: 'admin',
              password_hash: params[0],
              nome_completo: 'Administrador ORCA',
              email: 'admin@orca.com',
              role: 'admin',
              ativo: 1,
              created_at: new Date().toISOString()
            };
            usuarios.insert(user);
          }
          return { lastInsertRowid: 1, changes: 1 };
        }
      };
    }
  };
}

module.exports = { getDb };
