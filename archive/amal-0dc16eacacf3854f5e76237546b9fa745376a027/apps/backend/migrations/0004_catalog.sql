-- Catalog owns the taxonomy and curated service items.
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS service_categories (
  id TEXT PRIMARY KEY,
  parent_id TEXT REFERENCES service_categories(id) ON DELETE RESTRICT,
  name_ar TEXT NOT NULL,
  name_fr TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description_ar TEXT,
  description_fr TEXT,
  icon_key TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_service_categories_parent_active
  ON service_categories(parent_id, is_active, sort_order);

CREATE TABLE IF NOT EXISTS service_items (
  id TEXT PRIMARY KEY,
  category_id TEXT NOT NULL REFERENCES service_categories(id) ON DELETE RESTRICT,
  name_ar TEXT NOT NULL,
  name_fr TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description_ar TEXT,
  description_fr TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_service_items_category_active
  ON service_items(category_id, is_active, sort_order);

-- Empty until the catalog exceeds 5,000 rows. Daily Cron syncs it without triggers.
CREATE VIRTUAL TABLE IF NOT EXISTS catalog_search_fts USING fts5(
  entity_type UNINDEXED,
  entity_id UNINDEXED,
  category_id UNINDEXED,
  name_ar,
  name_fr,
  tokenize = 'unicode61'
);

INSERT OR IGNORE INTO service_categories
(id, parent_id, name_ar, name_fr, slug, sort_order, is_active, created_at, updated_at)
VALUES
('01ARZ3NDEKTSV4RRFFQ69G5F01', NULL, 'السباكة', 'Plomberie', 'plomberie', 1, 1, 0, 0),
('01ARZ3NDEKTSV4RRFFQ69G5F02', NULL, 'الكهرباء', 'Électricité', 'electricite', 2, 1, 0, 0),
('01ARZ3NDEKTSV4RRFFQ69G5F03', NULL, 'الدهان', 'Peinture', 'peinture', 3, 1, 0, 0),
('01ARZ3NDEKTSV4RRFFQ69G5F04', NULL, 'البناء والترميم', 'Maçonnerie', 'maconnerie', 4, 1, 0, 0),
('01ARZ3NDEKTSV4RRFFQ69G5F05', NULL, 'النجارة', 'Menuiserie', 'menuiserie', 5, 1, 0, 0),
('01ARZ3NDEKTSV4RRFFQ69G5F06', NULL, 'التكييف والتبريد', 'Climatisation', 'climatisation', 6, 1, 0, 0),
('01ARZ3NDEKTSV4RRFFQ69G5F07', NULL, 'التنظيف', 'Nettoyage', 'nettoyage', 7, 1, 0, 0),
('01ARZ3NDEKTSV4RRFFQ69G5F08', NULL, 'الحدائق', 'Jardinage', 'jardinage', 8, 1, 0, 0),
('01ARZ3NDEKTSV4RRFFQ69G5F09', NULL, 'نقل الأثاث', 'Déménagement', 'demenagement', 9, 1, 0, 0),
('01ARZ3NDEKTSV4RRFFQ69G5F10', NULL, 'إصلاح الأجهزة الكهرومنزلية', 'Électroménager', 'electromenager', 10, 1, 0, 0),
('01ARZ3NDEKTSV4RRFFQ69G5F11', NULL, 'الإعلام الآلي', 'Informatique', 'informatique', 11, 1, 0, 0),
('01ARZ3NDEKTSV4RRFFQ69G5F12', NULL, 'اللحام', 'Soudure', 'soudure', 12, 1, 0, 0);

INSERT OR IGNORE INTO service_items
(id, category_id, name_ar, name_fr, slug, sort_order, is_active, created_at, updated_at)
VALUES
('01ARZ3NDEKTSV4RRFFQ69G5G01', '01ARZ3NDEKTSV4RRFFQ69G5F01', 'إصلاح تسربات المياه', 'Réparation de fuites', 'reparation-fuites-eau', 1, 1, 0, 0),
('01ARZ3NDEKTSV4RRFFQ69G5G02', '01ARZ3NDEKTSV4RRFFQ69G5F01', 'تركيب الحنفيات', 'Installation de robinetterie', 'installation-robinetterie', 2, 1, 0, 0),
('01ARZ3NDEKTSV4RRFFQ69G5G03', '01ARZ3NDEKTSV4RRFFQ69G5F02', 'إصلاح الأعطال الكهربائية', 'Dépannage électrique', 'depannage-electrique', 1, 1, 0, 0),
('01ARZ3NDEKTSV4RRFFQ69G5G04', '01ARZ3NDEKTSV4RRFFQ69G5F02', 'تركيب الإنارة', 'Installation d’éclairage', 'installation-eclairage', 2, 1, 0, 0),
('01ARZ3NDEKTSV4RRFFQ69G5G05', '01ARZ3NDEKTSV4RRFFQ69G5F03', 'دهان داخلي', 'Peinture intérieure', 'peinture-interieure', 1, 1, 0, 0),
('01ARZ3NDEKTSV4RRFFQ69G5G06', '01ARZ3NDEKTSV4RRFFQ69G5F03', 'دهان خارجي', 'Peinture extérieure', 'peinture-exterieure', 2, 1, 0, 0),
('01ARZ3NDEKTSV4RRFFQ69G5G07', '01ARZ3NDEKTSV4RRFFQ69G5F04', 'ترميم الجدران', 'Rénovation des murs', 'renovation-murs', 1, 1, 0, 0),
('01ARZ3NDEKTSV4RRFFQ69G5G08', '01ARZ3NDEKTSV4RRFFQ69G5F04', 'أعمال البناء الصغيرة', 'Petits travaux de maçonnerie', 'petits-travaux-maconnerie', 2, 1, 0, 0),
('01ARZ3NDEKTSV4RRFFQ69G5G09', '01ARZ3NDEKTSV4RRFFQ69G5F05', 'إصلاح الأبواب والنوافذ', 'Réparation portes et fenêtres', 'reparation-portes-fenetres', 1, 1, 0, 0),
('01ARZ3NDEKTSV4RRFFQ69G5G10', '01ARZ3NDEKTSV4RRFFQ69G5F05', 'صناعة الأثاث الخشبي', 'Fabrication de meubles en bois', 'meubles-bois', 2, 1, 0, 0),
('01ARZ3NDEKTSV4RRFFQ69G5G11', '01ARZ3NDEKTSV4RRFFQ69G5F06', 'تركيب المكيفات', 'Installation de climatisation', 'installation-climatisation', 1, 1, 0, 0),
('01ARZ3NDEKTSV4RRFFQ69G5G12', '01ARZ3NDEKTSV4RRFFQ69G5F06', 'صيانة المكيفات', 'Maintenance de climatisation', 'maintenance-climatisation', 2, 1, 0, 0),
('01ARZ3NDEKTSV4RRFFQ69G5G13', '01ARZ3NDEKTSV4RRFFQ69G5F07', 'تنظيف المنازل', 'Nettoyage de maisons', 'nettoyage-maisons', 1, 1, 0, 0),
('01ARZ3NDEKTSV4RRFFQ69G5G14', '01ARZ3NDEKTSV4RRFFQ69G5F07', 'تنظيف المكاتب', 'Nettoyage de bureaux', 'nettoyage-bureaux', 2, 1, 0, 0),
('01ARZ3NDEKTSV4RRFFQ69G5G15', '01ARZ3NDEKTSV4RRFFQ69G5F08', 'العناية بالحدائق', 'Entretien de jardins', 'entretien-jardins', 1, 1, 0, 0),
('01ARZ3NDEKTSV4RRFFQ69G5G16', '01ARZ3NDEKTSV4RRFFQ69G5F08', 'تقليم الأشجار', 'Taille des arbres', 'taille-arbres', 2, 1, 0, 0),
('01ARZ3NDEKTSV4RRFFQ69G5G17', '01ARZ3NDEKTSV4RRFFQ69G5F09', 'نقل الأثاث', 'Transport de meubles', 'transport-meubles', 1, 1, 0, 0),
('01ARZ3NDEKTSV4RRFFQ69G5G18', '01ARZ3NDEKTSV4RRFFQ69G5F09', 'تغليف الأثاث', 'Emballage de meubles', 'emballage-meubles', 2, 1, 0, 0),
('01ARZ3NDEKTSV4RRFFQ69G5G19', '01ARZ3NDEKTSV4RRFFQ69G5F10', 'إصلاح الغسالات', 'Réparation de lave-linge', 'reparation-lave-linge', 1, 1, 0, 0),
('01ARZ3NDEKTSV4RRFFQ69G5G20', '01ARZ3NDEKTSV4RRFFQ69G5F10', 'إصلاح الثلاجات', 'Réparation de réfrigérateurs', 'reparation-refrigerateurs', 2, 1, 0, 0),
('01ARZ3NDEKTSV4RRFFQ69G5G21', '01ARZ3NDEKTSV4RRFFQ69G5F11', 'صيانة الحاسوب', 'Maintenance informatique', 'maintenance-informatique', 1, 1, 0, 0),
('01ARZ3NDEKTSV4RRFFQ69G5G22', '01ARZ3NDEKTSV4RRFFQ69G5F11', 'المساعدة المعلوماتية', 'Assistance informatique', 'assistance-informatique', 2, 1, 0, 0),
('01ARZ3NDEKTSV4RRFFQ69G5G23', '01ARZ3NDEKTSV4RRFFQ69G5F12', 'أعمال اللحام المعدني', 'Soudure métallique', 'soudure-metallique', 1, 1, 0, 0),
('01ARZ3NDEKTSV4RRFFQ69G5G24', '01ARZ3NDEKTSV4RRFFQ69G5F12', 'صناعة البوابات المعدنية', 'Fabrication de portails', 'fabrication-portails', 2, 1, 0, 0);
