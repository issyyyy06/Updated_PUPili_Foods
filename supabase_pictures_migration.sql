-- =========================================================================
-- PUPili Foods — Supabase PostgreSQL Pictures Migration (Up to 10 Photos)
-- Note: api/_db.js runs these migrations automatically on API requests,
--       but you can also execute this directly in the Supabase SQL Editor.
-- =========================================================================

ALTER TABLE stalls
  ADD COLUMN IF NOT EXISTS image_url TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS images_json TEXT NOT NULL DEFAULT '[]',
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

ALTER TABLE foods
  ADD COLUMN IF NOT EXISTS is_available SMALLINT NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS image_url TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS images_json TEXT NOT NULL DEFAULT '[]',
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

INSERT INTO foods (food_code, stall_id, name, category, price, rating, is_popular, is_available, image_url, images_json, description, updated_at)
VALUES
  ('fd01', 1, 'Sizzling Pork Sisig Rice', 'Rice Meals', 65.00, 4.8, 1, 1, '', '[]', 'Sizzling chopped pork sisig topped with calamansi, chili, and egg over steamed white rice.', NOW()),
  ('fd08', 1, 'Lagoon Isaw Skewers (6pcs)', 'Snacks', 30.00, 4.5, 1, 1, '', '[]', 'Char-grilled chicken & pork skewers basted in sweet-savory glaze with spiced vinegar.', NOW()),
  ('fd11', 1, 'Crispy Tofu Sisig Bowl', 'Rice Meals', 55.00, 4.6, 0, 1, '', '[]', 'Golden crispy tofu cubes tossed in creamy pepper sisig dressing served over hot rice.', NOW()),
  ('fd02', 2, 'Honey Garlic Glazed Wings', 'Fast Food', 120.00, 4.9, 1, 1, '', '[]', '4-piece double-fried chicken wings glazed in honey garlic butter sauce with steamed rice.', NOW()),
  ('fd12', 2, 'Yangnyeom Spicy Wings', 'Fast Food', 125.00, 4.7, 1, 1, '', '[]', 'Korean-style sweet and spicy gochujang glazed chicken wings topped with toasted sesame.', NOW()),
  ('fd05', 3, 'Okinawa Brown Sugar Milk Tea', 'Drinks', 55.00, 4.4, 1, 1, '', '[]', 'Roasted brown-sugar milk tea with warm chewy tapioca pearls and cream cheese foam.', NOW()),
  ('fd13', 3, 'Lychee Green Tea Cooler', 'Drinks', 50.00, 4.5, 0, 1, '', '[]', 'Jasmine green tea infused with sweet lychee syrup and coconut jelly.', NOW()),
  ('fd07', 4, 'Special Ube Halo-Halo', 'Desserts', 45.00, 4.6, 1, 1, '', '[]', 'Shaved ice dessert loaded with house-made ube halaya, leche flan, saba, and nata.', NOW()),
  ('fd14', 4, 'Creamy Mais Con Yelo', 'Desserts', 40.00, 4.5, 0, 1, '', '[]', 'Sweet whole kernel corn layered with crushed ice, evaporated milk, and cornflakes.', NOW()),
  ('fd06', 5, 'Quarter Pound Cheese Burger', 'Fast Food', 85.00, 4.6, 1, 1, '', '[]', 'Flame-grilled beef patty with melted cheddar, crisp lettuce, tomato, and house burger sauce.', NOW()),
  ('fd15', 5, 'Cheesy Bacon Fries Overload', 'Snacks', 65.00, 4.4, 0, 1, '', '[]', 'Crispy crinkle-cut fries drizzled with warm cheddar cheese sauce and smoky bacon bits.', NOW()),
  ('fd04', 6, 'Iced Caramel Macchiato', 'Drinks', 45.00, 4.5, 1, 1, '', '[]', 'Smooth cold brew espresso layered with milk and rich buttery caramel drizzle.', NOW()),
  ('fd10', 6, 'Iced Spanish Latte', 'Drinks', 40.00, 4.6, 0, 1, '', '[]', 'Bold espresso shaken with sweetened condensed milk and fresh milk over ice.', NOW()),
  ('fd09', 7, 'Batangas Lomi Overload', 'Rice Meals', 60.00, 4.5, 0, 0, '', '[]', 'Thick egg noodles in rich savory broth topped with chicharon, kikiam, meatballs, and egg.', NOW()),
  ('fd03', 8, 'Mango Graham Shake', 'Drinks', 50.00, 4.7, 1, 1, '', '[]', 'Fresh Carabao mango shake topped with crushed graham crackers, pearls, and caramel.', NOW()),
  ('fd16', 8, 'Avocado Graham Shake', 'Drinks', 55.00, 4.6, 1, 1, '', '[]', 'Creamy blended avocado shake layered with sweet milk and crunchy graham streusel.', NOW())
ON CONFLICT (food_code) DO NOTHING;
