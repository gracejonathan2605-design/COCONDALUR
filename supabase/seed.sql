-- DONNÉES DE DÉMO (is_demo = true). Aucun produit, prix, prestation, horaire ou professionnel n'est réel.
-- À supprimer avant la mise en production : delete from products where is_demo; etc.

insert into product_categories (slug, name, sort_order) values
  ('dermocosmetique','Dermocosmétique',1),('soins-du-visage','Soins du visage',2),('soins-du-corps','Soins du corps',3),
  ('soins-capillaires','Soins capillaires',4),('hygiene-et-bien-etre','Hygiène et bien-être',5),('nutrition','Nutrition',6),('puericulture','Puériculture',7)
on conflict (slug) do nothing;

insert into products (category_id, slug, name, brand, description, price_fcfa, is_demo, is_featured, is_new)
select c.id, v.slug, '[DÉMO] ' || v.name, 'Marque démo', 'Produit de démonstration. Description et conseils à valider par la direction.', v.price, true, v.feat, v.nw
from (values
  ('soins-du-visage','demo-produit-1','Crème hydratante visage',1000,true,false),
  ('soins-du-visage','demo-produit-2','Sérum éclat',2000,false,true),
  ('soins-du-corps','demo-produit-3','Lait corps nourrissant',1500,false,false),
  ('soins-capillaires','demo-produit-4','Huile capillaire',1200,true,false),
  ('hygiene-et-bien-etre','demo-produit-5','Gel nettoyant doux',800,false,false),
  ('nutrition','demo-produit-6','Complément alimentaire',2500,false,true),
  ('puericulture','demo-produit-7','Crème change bébé',900,false,false)
) as v(cat, slug, name, price, feat, nw) join product_categories c on c.slug = v.cat
on conflict (slug) do nothing;

insert into inventory (product_id, quantity) select id, 20 from products where is_demo on conflict do nothing;

insert into service_categories (slug, name, kind, sort_order) values
  ('soins-esthetiques','Soins esthétiques','aesthetic',1),('nutrition','Nutrition','nutrition',2),('kinesitherapie','Kinésithérapie','physiotherapy',3)
on conflict (slug) do nothing;

insert into services (category_id, slug, name, description, duration_minutes, price_fcfa, is_demo)
select c.id, v.slug, '[DÉMO] ' || v.name, 'Prestation de démonstration : durée, tarif et description à définir par la direction.', v.dur, v.price, true
from (values
  ('soins-esthetiques','demo-prestation-1','Soin du visage',60,5000),
  ('soins-esthetiques','demo-prestation-2','Massage',60,6000),
  ('nutrition','demo-prestation-4','Consultation nutritionnelle',45,4000),
  ('kinesitherapie','demo-prestation-5','Consultation de kinésithérapie',45,4500)
) as v(cat, slug, name, dur, price) join service_categories c on c.slug = v.cat
on conflict (slug) do nothing;

insert into professionals (display_name, job_title, kind, bio, is_validated, is_demo)
select * from (values
  ('[DÉMO] Esthéticienne','Esthéticienne','esthetician','Profil de démonstration.',true,true),
  ('[DÉMO] Kinésithérapeute','Kinésithérapeute','physiotherapist','Profil de démonstration.',true,true),
  ('[DÉMO] Nutritionniste','Nutritionniste','nutritionist','Profil de démonstration.',true,true)
) v(a,b,c,d,e,f) where not exists (select 1 from professionals where is_demo);

insert into professional_services (professional_id, service_id)
select p.id, s.id from professionals p join services s on
  (p.kind = 'esthetician' and s.slug in ('demo-prestation-1','demo-prestation-2')) or
  (p.kind = 'physiotherapist' and s.slug = 'demo-prestation-5') or
  (p.kind = 'nutritionist' and s.slug = 'demo-prestation-4')
where p.is_demo on conflict do nothing;

insert into professional_availabilities (professional_id, weekday, start_time, end_time)
select p.id, d, '09:00', '17:00' from professionals p, generate_series(1,5) d
where p.is_demo and not exists (select 1 from professional_availabilities a where a.professional_id = p.id);
insert into professional_breaks (professional_id, weekday, start_time, end_time)
select p.id, d, '12:30', '13:30' from professionals p, generate_series(1,5) d
where p.is_demo and not exists (select 1 from professional_breaks b where b.professional_id = p.id);
