-- WOG COMPUTER V5.3.0 — categorias comerciais para kits de informática.
-- Migration 0021: adiciona subcategorias sem alterar produtos existentes.
PRAGMA foreign_keys = ON;

INSERT OR IGNORE INTO categories
(id,parent_id,name,slug,description,sort_order,is_active)
VALUES
('PER-kit-teclado-mouse','PER','Kit Teclado e Mouse','kit-teclado-e-mouse','Combos e conjuntos de teclado e mouse para uso doméstico, profissional e gamer.',6,1),
('COM-kit-interno','COM','Kit Interno','kit-interno','Kits e conjuntos de componentes internos para montagem, atualização e manutenção de computadores.',7,1);
