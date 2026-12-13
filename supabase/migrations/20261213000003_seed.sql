-- Starting catalogue. Everything here is editable from the owner dashboard.

-- Delivery area: Chennai city pincodes 600001-600130 as a starting point.
-- Switch off any the business doesn't cover (dashboard or SQL).
insert into delivery_areas (pincode, area_name)
select lpad((600000 + n)::text, 6, '0'), 'Chennai'
from generate_series(1, 130) n;

-- Baskets (vessels) per size
update basket_sizes set vessel = case code
  when 'mini'   then 'Carved pine crate'
  when 'small'  then 'Small wicker basket'
  when 'medium' then 'Round wicker basket'
  when 'large'  then 'Large handled wicker basket' end;

-- Items: name, category, spaces, figure, colour
insert into items (category_id, name, slot_weight, figure_kind, figure_color)
select c.id, v.name, v.w, v.kind, v.color
from (values
  ('Fruit','Apples (2)',1,'fruit','#D9423A'), ('Fruit','Oranges (2)',1,'fruit','#F08A24'),
  ('Fruit','Pomegranate',1,'fruit','#B8282E'), ('Fruit','Dragon fruit',1,'fruit','#E0408A'),
  ('Fruit','Kiwis (3)',1,'fruit','#8B6A3E'), ('Fruit','Grapes, one bunch',1,'grapes','#9BC24A'),
  ('Fruit','Mangoes (in season)',1,'fruit','#F2B731'), ('Fruit','Pineapple',2,'pineapple','#E2A93B'),
  ('Flowers','Carnations (3 stems)',1,'flower','#F2A3B9'), ('Flowers','Gerberas (3 stems)',1,'flower','#E8457A'),
  ('Flowers','Chrysanthemum bunch',1,'flower','#B57AC9'), ('Flowers','Statice and baby''s breath',1,'flower','#8E7CC3'),
  ('Flowers','Orchid stem',2,'stem','#9B3FA0'), ('Flowers','Lilies',2,'stem','#F3C6D8'),
  ('Sweets','Traditional sweet box',1,'box','#C0392B'), ('Sweets','Kaju katli box',1,'box','#D9B56E'),
  ('Sweets','Chocolate bar',1,'bar','#5B2A86'), ('Sweets','Hot chocolate mix',1,'packet','#3B2A26'),
  ('Sweets','Brownie box',1,'box','#6B3E26'),
  ('Snacks','Nacho chips',1,'packet','#F2C230'), ('Snacks','Gourmet popcorn',1,'packet','#C8102E'),
  ('Snacks','Makhana jar',1,'jar','#E8A33C'), ('Snacks','Multigrain khakhra',1,'packet','#8C1D2E'),
  ('Snacks','Sugar-free biscuits',1,'packet','#F28C28'), ('Snacks','Roasted peanuts',1,'packet','#6B3E8C'),
  ('Snacks','Flavoured milk',1,'bottle','#C9E06A'),
  ('Nuts & dry fruit','Almonds, lace-wrapped jar',1,'jar','#C9965E'), ('Nuts & dry fruit','Cashews jar',1,'jar','#E6D2A8'),
  ('Nuts & dry fruit','Walnuts bottle',1,'bottle','#B88A57'), ('Nuts & dry fruit','Honey sticks',1,'sticks','#E0A030'),
  ('Nuts & dry fruit','Trail-mix vial',1,'bottle','#9C6B3E'),
  ('Self-care','Handmade soap',1,'soap','#EAD7C3'), ('Self-care','Scented candle',1,'candle','#E9D5F0'),
  ('Self-care','Body wash',1,'bottle','#F1E6D6'), ('Self-care','Bath flowers',1,'jar','#B7A6E0'),
  ('Self-care','Journal',1,'book','#4E1A63')
) as v(cat, name, w, kind, color)
join categories c on c.name = v.cat;

-- Signature hampers
insert into presets (slug, name, size_id, description, image_url, vessel, sort)
select v.slug, v.name, s.id, v.description, '/images/' || v.img || '.jpg', v.vessel, v.sort
from (values
  ('lace-crate','The Lace Crate','mini','A carved pine crate with a lace handle, filled with sugar-free biscuits, roasted peanuts and flavoured milk.','lace-crate','Carved pine crate with lace handle',1),
  ('garden-crate','Garden Crate','mini','Chrysanthemums, gerberas and orchids tucked around seasonal fruit and red grapes.','garden-crate','White wooden crate',2),
  ('little-lily','Little Lily','mini','A stargazer lily with lavender blooms in a white lace crate.','little-lily','White lace crate',3),
  ('jute-and-jar','Jute & Jar','small','Spiced and roasted nuts in glass jars, wafer rolls and a trail-mix vial, wrapped in sheer tulle and jute.','jute-jar','Carved pine crate',4),
  ('lavender-hour','Lavender Hour','small','A calm self-care basket: candles, bath flowers, body care, a journal and fresh statice.','lavender-hour','Lace-lined wicker basket',5),
  ('sunlit-self-care','Sunlit Self-Care','small','Handmade soaps, body wash and a candle in a bright woven tray with lilac chrysanthemums.','sunlit','Yellow woven tray',6),
  ('blush-and-bloom','Blush & Bloom','medium','Dragon fruit, apples and kiwi with gerberas and carnations, chocolate and hot cocoa, wrapped in blush tulle.','blush-bloom','Round wicker basket, blush tulle',7),
  ('the-pantry-edit','The Pantry Edit','medium','Lace-wrapped jars of nuts, honey sticks, brownies and snacks in a pink-lined basket.','pantry-edit','Pink-lined wicker basket',8),
  ('weekend-picnic','Weekend Picnic','medium','Mangoes, pomegranates and oranges with popcorn, nachos and makhana, finished with a dried-rose bow.','weekend','Long wicker basket',9),
  ('the-grand-velvet','The Grand Velvet','large','Our fullest basket: fruit, orchids and carnations, gourmet snacks and honey, with a ribbon finish.','grand-velvet','Large wicker basket with paper fan',10),
  ('lily-grandeur','Lily Grandeur','large','White and stargazer lilies over pineapple, oranges and grapes, with a full spread of treats.','lily-grandeur','Large wicker basket, white tulle',11),
  ('carnival-bloom','Carnival Bloom','large','Carnations, chrysanthemums and fruit with chocolate and snacks, topped with a bright posy.','carnival','Large handled wicker basket',12)
) as v(slug, name, size, description, img, vessel, sort)
join basket_sizes s on s.code = v.size;

-- What's inside each (used for the shopping list; she can edit these)
insert into preset_items (preset_id, item_id, qty)
select p.id, i.id, v.qty
from (values
  ('lace-crate','Sugar-free biscuits',2), ('lace-crate','Roasted peanuts',1), ('lace-crate','Flavoured milk',1), ('lace-crate','Trail-mix vial',1),
  ('garden-crate','Chrysanthemum bunch',1), ('garden-crate','Gerberas (3 stems)',1), ('garden-crate','Oranges (2)',1), ('garden-crate','Grapes, one bunch',1), ('garden-crate','Pomegranate',1),
  ('little-lily','Lilies',1), ('little-lily','Statice and baby''s breath',1), ('little-lily','Chrysanthemum bunch',1), ('little-lily','Chocolate bar',1),
  ('jute-and-jar','Almonds, lace-wrapped jar',2), ('jute-and-jar','Cashews jar',2), ('jute-and-jar','Trail-mix vial',2), ('jute-and-jar','Chocolate bar',2), ('jute-and-jar','Makhana jar',2),
  ('lavender-hour','Scented candle',2), ('lavender-hour','Bath flowers',2), ('lavender-hour','Body wash',2), ('lavender-hour','Journal',1), ('lavender-hour','Statice and baby''s breath',2), ('lavender-hour','Handmade soap',1),
  ('sunlit-self-care','Handmade soap',3), ('sunlit-self-care','Body wash',2), ('sunlit-self-care','Scented candle',2), ('sunlit-self-care','Chrysanthemum bunch',2), ('sunlit-self-care','Bath flowers',1),
  ('blush-and-bloom','Dragon fruit',2), ('blush-and-bloom','Apples (2)',2), ('blush-and-bloom','Kiwis (3)',1), ('blush-and-bloom','Oranges (2)',1), ('blush-and-bloom','Gerberas (3 stems)',2), ('blush-and-bloom','Carnations (3 stems)',2), ('blush-and-bloom','Chocolate bar',2), ('blush-and-bloom','Hot chocolate mix',2), ('blush-and-bloom','Statice and baby''s breath',1),
  ('the-pantry-edit','Almonds, lace-wrapped jar',3), ('the-pantry-edit','Cashews jar',2), ('the-pantry-edit','Walnuts bottle',2), ('the-pantry-edit','Honey sticks',1), ('the-pantry-edit','Brownie box',2), ('the-pantry-edit','Nacho chips',1), ('the-pantry-edit','Makhana jar',2), ('the-pantry-edit','Trail-mix vial',2),
  ('weekend-picnic','Mangoes (in season)',3), ('weekend-picnic','Pomegranate',2), ('weekend-picnic','Oranges (2)',2), ('weekend-picnic','Gourmet popcorn',2), ('weekend-picnic','Nacho chips',2), ('weekend-picnic','Makhana jar',2), ('weekend-picnic','Apples (2)',2),
  ('the-grand-velvet','Pineapple',1), ('the-grand-velvet','Orchid stem',1), ('the-grand-velvet','Carnations (3 stems)',2), ('the-grand-velvet','Apples (2)',2), ('the-grand-velvet','Oranges (2)',2), ('the-grand-velvet','Grapes, one bunch',1), ('the-grand-velvet','Nacho chips',1), ('the-grand-velvet','Gourmet popcorn',1), ('the-grand-velvet','Honey sticks',1), ('the-grand-velvet','Chocolate bar',2), ('the-grand-velvet','Chrysanthemum bunch',2), ('the-grand-velvet','Kiwis (3)',1), ('the-grand-velvet','Statice and baby''s breath',1),
  ('lily-grandeur','Lilies',2), ('lily-grandeur','Pineapple',1), ('lily-grandeur','Oranges (2)',2), ('lily-grandeur','Grapes, one bunch',2), ('lily-grandeur','Apples (2)',2), ('lily-grandeur','Nacho chips',1), ('lily-grandeur','Chocolate bar',2), ('lily-grandeur','Multigrain khakhra',1), ('lily-grandeur','Gerberas (3 stems)',2), ('lily-grandeur','Statice and baby''s breath',2),
  ('carnival-bloom','Carnations (3 stems)',3), ('carnival-bloom','Chrysanthemum bunch',2), ('carnival-bloom','Apples (2)',2), ('carnival-bloom','Dragon fruit',1), ('carnival-bloom','Oranges (2)',2), ('carnival-bloom','Chocolate bar',2), ('carnival-bloom','Hot chocolate mix',2), ('carnival-bloom','Multigrain khakhra',1), ('carnival-bloom','Nacho chips',1), ('carnival-bloom','Pineapple',1), ('carnival-bloom','Statice and baby''s breath',2)
) as v(preset, item, qty)
join presets p on p.slug = v.preset
join items i on i.name = v.item;
