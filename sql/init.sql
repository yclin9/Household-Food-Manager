DROP TABLE Require CASCADE CONSTRAINTS;
DROP TABLE Sell CASCADE CONSTRAINTS;
DROP TABLE OnlineStore CASCADE CONSTRAINTS;
DROP TABLE PhysicalStore CASCADE CONSTRAINTS;
DROP TABLE ShoppingItem CASCADE CONSTRAINTS;
DROP TABLE Meal CASCADE CONSTRAINTS;
DROP TABLE MealDayInfo CASCADE CONSTRAINTS;
DROP TABLE StockItem CASCADE CONSTRAINTS;
DROP TABLE StorageLocation CASCADE CONSTRAINTS;
DROP TABLE ShoppingList CASCADE CONSTRAINTS;
DROP TABLE MealPlan CASCADE CONSTRAINTS;
DROP TABLE Recipe CASCADE CONSTRAINTS;
DROP TABLE Ingredient CASCADE CONSTRAINTS;
DROP TABLE GroceryStore CASCADE CONSTRAINTS;
DROP TABLE "User" CASCADE CONSTRAINTS;
DROP TABLE Household CASCADE CONSTRAINTS;
DROP TABLE PostalCode CASCADE CONSTRAINTS;

CREATE TABLE PostalCode (
 postal_code VARCHAR(10) PRIMARY KEY,
 province VARCHAR(50),
 city VARCHAR(50)
);

CREATE TABLE Household (
 id INTEGER PRIMARY KEY,
 name VARCHAR(100),
 street VARCHAR(50) NOT NULL,
 street# INTEGER NOT NULL,
 unit# INTEGER NOT NULL,
 postal_code VARCHAR(10) NOT NULL,
 FOREIGN KEY (postal_code)
 REFERENCES PostalCode(postal_code),
 UNIQUE (postal_code, street, street#, unit#)
);

CREATE TABLE "User" (
 id INTEGER PRIMARY KEY,
 name VARCHAR(100),
 household_id INTEGER NOT NULL,
 FOREIGN KEY (household_id)
 REFERENCES Household(id)
 ON DELETE CASCADE
);

CREATE TABLE GroceryStore (
 store_id INTEGER PRIMARY KEY,
 name VARCHAR(100)
);

CREATE TABLE Ingredient (
 name VARCHAR(100) PRIMARY KEY,
 category VARCHAR(50),
 unit VARCHAR(20)
);

CREATE TABLE Recipe (
 recipe_id INTEGER PRIMARY KEY,
 name VARCHAR(100) NOT NULL,
 prep_time INTEGER,
 difficulty VARCHAR(20),
 serving INTEGER NOT NULL,
 instruction VARCHAR(4000),
 UNIQUE (name, serving)
);

/*
 Foreign Key Handling: We use ON DELETE CASCADE because when a household is
 deleted, its associated meal plans should also be deleted.
*/
CREATE TABLE MealPlan (
 plan_id INTEGER PRIMARY KEY,
 name VARCHAR(100) NOT NULL,
 start_date DATE NOT NULL,
 end_date DATE NOT NULL,
 household_id INTEGER NOT NULL,
 FOREIGN KEY (household_id)
 REFERENCES Household(id)
 ON DELETE CASCADE,
 UNIQUE (name, start_date, end_date)
);

/*
 Foreign Key Handling: We use ON DELETE CASCADE because when a household is
 deleted, its shopping lists are no longer needed and should also be deleted.
*/
CREATE TABLE ShoppingList (
 list_id INTEGER PRIMARY KEY,
 name VARCHAR(100),
 create_date DATE,
 status VARCHAR(30),
 household_id INTEGER NOT NULL,
 FOREIGN KEY (household_id)
 REFERENCES Household(id)
 ON DELETE CASCADE
);

/*
 Foreign Key Handling: We use ON DELETE CASCADE because when a household is
 deleted, its storage locations should also be deleted.
*/
CREATE TABLE StorageLocation (
 household_id INTEGER,
 name VARCHAR(100),
 type VARCHAR(50),
 PRIMARY KEY (household_id, name, type),
 FOREIGN KEY (household_id)
 REFERENCES Household(id)
 ON DELETE CASCADE
);

CREATE TABLE StockItem (
 household_id INTEGER,
 batch_num INTEGER,
 quantity DECIMAL(10,2),
 exp_date DATE,
 ingredient_name VARCHAR(100) NOT NULL,
 location_name VARCHAR(100) NOT NULL,
 location_type VARCHAR(50) NOT NULL,
 PRIMARY KEY (household_id, batch_num),
 FOREIGN KEY (household_id)
 REFERENCES Household(id)
 ON DELETE CASCADE,
 FOREIGN KEY (ingredient_name)
 REFERENCES Ingredient(name),
 FOREIGN KEY (household_id, location_name, location_type)
 REFERENCES StorageLocation(household_id, name, type)
 ON DELETE CASCADE,
 CHECK (quantity >= 0)
);

CREATE TABLE MealDayInfo (
 meal_date DATE PRIMARY KEY,
 day_of_week VARCHAR(10)
);

/*
 Foreign Key Handling: We use ON DELETE CASCADE for the foreign key referencing
 MealPlan because when a meal plan is deleted, its associated meals should also be
 deleted.

 For the foreign keys referencing Recipe and MealDayInfo, we use ON DELETE NO
 ACTION because a recipe or date record should not be deleted while it is still
 referenced by a meal.
*/
CREATE TABLE Meal (
 plan_id INTEGER,
 meal_num INTEGER,
 type VARCHAR(30),
 meal_date DATE,
 recipe_id INTEGER NOT NULL,
 PRIMARY KEY (plan_id, meal_num),
 FOREIGN KEY (plan_id)
 REFERENCES MealPlan(plan_id)
 ON DELETE CASCADE,
 FOREIGN KEY (recipe_id)
 REFERENCES Recipe(recipe_id),
 FOREIGN KEY (meal_date)
 REFERENCES MealDayInfo(meal_date)
);



/*
 Foreign Key Handling: We use ON DELETE CASCADE for the foreign key referencing
 ShoppingList because when the list is deleted, its items should also be deleted.

 For the foreign key referencing Ingredient, we use ON DELETE NO ACTION because
 an ingredient should not be deleted while it is still included in a shopping list.
*/
CREATE TABLE ShoppingItem (
 list_id INTEGER,
 item_num INTEGER,
 ingredient_name VARCHAR(100) NOT NULL,
 quantity DECIMAL(10,2),
 PRIMARY KEY (list_id, item_num),
 FOREIGN KEY (list_id)
 REFERENCES ShoppingList(list_id)
 ON DELETE CASCADE,
 FOREIGN KEY (ingredient_name)
 REFERENCES Ingredient(name),
 CHECK (quantity > 0)
);

/*
Foreign Key Handling: We use ON DELETE CASCADE for the foreign key referencing
GroceryStore because when a grocery store is deleted, its corresponding physical store
record should also be deleted.

For the foreign key referencing PostalCode, we use ON DELETE NO ACTION because
a postal code should not be deleted while it is still used by a physical store.
*/
CREATE TABLE PhysicalStore (
 store_id INTEGER PRIMARY KEY,
 branch_name VARCHAR(100),
 street VARCHAR(50) NOT NULL,
 street# INTEGER NOT NULL,
 unit# INTEGER NOT NULL,
 postal_code VARCHAR(10) NOT NULL,
 opening_hour VARCHAR(100),
 FOREIGN KEY (store_id)
 REFERENCES GroceryStore(store_id)
 ON DELETE CASCADE,
 FOREIGN KEY (postal_code)
 REFERENCES PostalCode(postal_code),
 UNIQUE (postal_code, street, street#, unit#)
);

/*
Foreign Key Handling: We use ON DELETE CASCADE because when a grocery store
is deleted, its corresponding online store record should also be deleted.
*/
CREATE TABLE OnlineStore (
 store_id INTEGER PRIMARY KEY,
 website VARCHAR(255),
 delivery_fee DECIMAL(10,2),
 min_order_amount DECIMAL(10,2),
 FOREIGN KEY (store_id)
 REFERENCES GroceryStore(store_id)
 ON DELETE CASCADE,
 CHECK (delivery_fee >= 0),
 CHECK (min_order_amount >= 0)
);

/*
Foreign Key Handling: We use ON DELETE CASCADE for the foreign key referencing
GroceryStore because when the store is deleted, its selling records should also be
deleted.

For the foreign key referencing Ingredient, we use ON DELETE NO ACTION because
an ingredient should not be deleted while it is still sold by a store.
*/
CREATE TABLE Sell (
 store_id INTEGER,
 ingredient_name VARCHAR(100),
 price DECIMAL(10,2) NOT NULL,
 PRIMARY KEY (store_id, ingredient_name),
 FOREIGN KEY (store_id)
 REFERENCES GroceryStore(store_id)
 ON DELETE CASCADE,
 FOREIGN KEY (ingredient_name)
 REFERENCES Ingredient(name),
 CHECK (price >= 0)
);

/*
Foreign Key Handling: We use ON DELETE CASCADE for the foreign key referencing
Recipe because when a recipe is deleted, its ingredient requirements should also be
deleted.

For the foreign key referencing Ingredient, we use ON DELETE NO ACTION because
an ingredient should not be deleted while it is still required by a recipe.
*/
CREATE TABLE Require (
 recipe_id INTEGER,
 ingredient_name VARCHAR(100),
 required_quantity DECIMAL(10,2) NOT NULL,
 PRIMARY KEY (recipe_id, ingredient_name),
 FOREIGN KEY (recipe_id)
 REFERENCES Recipe(recipe_id)
 ON DELETE CASCADE,
 FOREIGN KEY (ingredient_name)
 REFERENCES Ingredient(name),
 CHECK (required_quantity > 0)
);

INSERT INTO PostalCode VALUES ('V6T 1Z4', 'BC', 'Vancouver');
INSERT INTO PostalCode VALUES ('V5K 0A1', 'BC', 'Vancouver');
INSERT INTO PostalCode VALUES ('V6B 1A1', 'BC', 'Vancouver');
INSERT INTO PostalCode VALUES ('V5Z 1A1', 'BC', 'Vancouver');
INSERT INTO PostalCode VALUES ('V6E 1A1', 'BC', 'Vancouver');

INSERT INTO Household VALUES
(1, 'Smith Family', 'University Blvd', 1000, 101, 'V6T 1Z4');
INSERT INTO Household VALUES
(2, 'Lee Family', 'Hastings St', 2000, 202, 'V5K 0A1');
INSERT INTO Household VALUES
(3, 'Chen Family', 'Granville St', 3000, 303, 'V6B 1A1');
INSERT INTO Household VALUES
(4, 'Wang Family', 'Cambie St', 4000, 404, 'V5Z 1A1');
INSERT INTO Household VALUES
(5, 'Lin Family', 'Robson St', 5000, 505, 'V6E 1A1');

INSERT INTO "User" VALUES (1, 'Alice Smith', 1);
INSERT INTO "User" VALUES (2, 'Brian Lee', 2);
INSERT INTO "User" VALUES (3, 'Cathy Chen', 3);
INSERT INTO "User" VALUES (4, 'David Wang', 4);
INSERT INTO "User" VALUES (5, 'Emma Lin', 5);

INSERT INTO GroceryStore VALUES (1, 'Save-On-Foods');
INSERT INTO GroceryStore VALUES (2, 'Walmart');
INSERT INTO GroceryStore VALUES (3, 'TNT Supermarket');
INSERT INTO GroceryStore VALUES (4, 'Whole Foods');
INSERT INTO GroceryStore VALUES (5, 'Safeway');
INSERT INTO GroceryStore VALUES (6, 'FreshCart');
INSERT INTO GroceryStore VALUES (7, 'QuickGrocer');
INSERT INTO GroceryStore VALUES (8, 'DailyBasket');
INSERT INTO GroceryStore VALUES (9, 'GreenDelivery');
INSERT INTO GroceryStore VALUES (10, 'FoodExpress');

INSERT INTO Ingredient VALUES ('Egg', 'Protein', 'piece');
INSERT INTO Ingredient VALUES ('Milk', 'Dairy', 'ml');
INSERT INTO Ingredient VALUES ('Rice', 'Grain', 'g');
INSERT INTO Ingredient VALUES ('Tomato', 'Vegetable', 'piece');
INSERT INTO Ingredient VALUES ('Chicken', 'Meat', 'g');
INSERT INTO Ingredient VALUES ('Onion', 'Vegetable', 'piece');
INSERT INTO Ingredient VALUES ('Potato', 'Vegetable', 'piece');
INSERT INTO Ingredient VALUES ('Cheese', 'Dairy', 'g');

INSERT INTO Recipe VALUES
(1, 'Fried Rice', 20, 'Easy', 2,
'Cook rice, scramble eggs, and stir-fry together.');
INSERT INTO Recipe VALUES
(2, 'Tomato Omelette', 15, 'Easy', 1,
'Beat eggs, add tomatoes, and cook in a pan.');
INSERT INTO Recipe VALUES
(3, 'Chicken Rice Bowl', 30, 'Medium', 2,
'Cook chicken and serve over steamed rice.');
INSERT INTO Recipe VALUES
(4, 'Rice Pudding', 25, 'Easy', 4,
'Simmer rice with milk until creamy.');
INSERT INTO Recipe VALUES
(5, 'Chicken Tomato Soup', 40, 'Medium', 3,
'Simmer chicken and tomatoes until cooked.');

INSERT INTO MealPlan VALUES
(1, 'Weekly Plan A', DATE '2026-10-26',
DATE '2026-11-01', 1);
INSERT INTO MealPlan VALUES
(2, 'Weekly Plan B', DATE '2026-10-26',
DATE '2026-11-01', 2);
INSERT INTO MealPlan VALUES
(3, 'Healthy Meals', DATE '2026-10-26',
DATE '2026-11-01', 3);
INSERT INTO MealPlan VALUES
(4, 'Family Dinners', DATE '2026-10-26',
DATE '2026-11-01', 4);
INSERT INTO MealPlan VALUES
(5, 'Meal Prep', DATE '2026-10-26',
DATE '2026-11-01', 5);

INSERT INTO ShoppingList VALUES
(1, 'Weekly Groceries', DATE '2026-10-24', 'Active', 1);
INSERT INTO ShoppingList VALUES
(2, 'Breakfast Items', DATE '2026-10-24', 'Active', 2);
INSERT INTO ShoppingList VALUES
(3, 'Dinner Shopping', DATE '2026-10-24', 'Completed', 3);
INSERT INTO ShoppingList VALUES
(4, 'Healthy Foods', DATE '2026-10-24', 'Active', 4);
INSERT INTO ShoppingList VALUES
(5, 'Weekend Shopping', DATE '2026-10-24', 'Pending', 5);

INSERT INTO StorageLocation VALUES (1, 'Main Fridge', 'Refrigerator');
INSERT INTO StorageLocation VALUES (1, 'Kitchen Cabinet', 'Pantry');
INSERT INTO StorageLocation VALUES (2, 'Kitchen Cabinet', 'Pantry');
INSERT INTO StorageLocation VALUES (2, 'Main Fridge', 'Refrigerator');
INSERT INTO StorageLocation VALUES (3, 'Main Freezer', 'Freezer');
INSERT INTO StorageLocation VALUES (3, 'Kitchen Cabinet', 'Pantry');
INSERT INTO StorageLocation VALUES (4, 'Main Fridge', 'Refrigerator');
INSERT INTO StorageLocation VALUES (5, 'Kitchen Cabinet', 'Pantry');

INSERT INTO StockItem VALUES
(1, 1, 12, DATE '2026-11-10',
'Egg', 'Main Fridge', 'Refrigerator');
INSERT INTO StockItem VALUES
(1, 2, 1000, DATE '2026-12-01',
'Milk', 'Main Fridge', 'Refrigerator');
INSERT INTO StockItem VALUES
(1, 3, 6, DATE '2026-11-25',
'Tomato', 'Main Fridge', 'Refrigerator');
INSERT INTO StockItem VALUES
(1, 4, 500, DATE '2026-12-10',
'Cheese', 'Main Fridge', 'Refrigerator');
INSERT INTO StockItem VALUES
(1, 5, 4, DATE '2026-11-28',
'Onion', 'Kitchen Cabinet', 'Pantry');
INSERT INTO StockItem VALUES
(2, 1, 2000, DATE '2027-05-01',
'Rice', 'Kitchen Cabinet', 'Pantry');
INSERT INTO StockItem VALUES
(2, 2, 12, DATE '2026-12-05',
'Egg', 'Main Fridge', 'Refrigerator');
INSERT INTO StockItem VALUES
(2, 3, 500, DATE '2027-01-15',
'Cheese', 'Main Fridge', 'Refrigerator');
INSERT INTO StockItem VALUES
(2, 4, 5, DATE '2026-12-20',
'Potato', 'Kitchen Cabinet', 'Pantry');
INSERT INTO StockItem VALUES
(3, 1, 1000, DATE '2026-12-15',
'Chicken', 'Main Freezer', 'Freezer');
INSERT INTO StockItem VALUES
(3, 2, 1000, DATE '2027-04-01',
'Rice', 'Kitchen Cabinet', 'Pantry');
INSERT INTO StockItem VALUES
(3, 3, 500, DATE '2026-12-18',
'Chicken', 'Main Freezer', 'Freezer');
INSERT INTO StockItem VALUES
(3, 4, 3, DATE '2026-11-30',
'Onion', 'Kitchen Cabinet', 'Pantry');
INSERT INTO StockItem VALUES
(4, 1, 1000, DATE '2026-11-05',
'Milk', 'Main Fridge', 'Refrigerator');
INSERT INTO StockItem VALUES
(4, 2, 10, DATE '2026-12-01',
'Egg', 'Main Fridge', 'Refrigerator');
INSERT INTO StockItem VALUES
(4, 3, 500, DATE '2026-12-15',
'Cheese', 'Main Fridge', 'Refrigerator');
INSERT INTO StockItem VALUES
(4, 4, 4, DATE '2026-11-26',
'Tomato', 'Main Fridge', 'Refrigerator');
INSERT INTO StockItem VALUES
(5, 1, 5, DATE '2026-11-01',
'Tomato', 'Kitchen Cabinet', 'Pantry');
INSERT INTO StockItem VALUES
(5, 2, 2000, DATE '2027-06-01',
'Rice', 'Kitchen Cabinet', 'Pantry');
INSERT INTO StockItem VALUES
(5, 3, 6, DATE '2026-12-10',
'Potato', 'Kitchen Cabinet', 'Pantry');

INSERT INTO MealDayInfo VALUES (DATE '2026-10-26', 'Monday');
INSERT INTO MealDayInfo VALUES (DATE '2026-10-27', 'Tuesday');
INSERT INTO MealDayInfo VALUES (DATE '2026-10-28', 'Wednesday');
INSERT INTO MealDayInfo VALUES (DATE '2026-10-29', 'Thursday');
INSERT INTO MealDayInfo VALUES (DATE '2026-10-30', 'Friday');

INSERT INTO Meal VALUES (1, 1, 'Dinner', DATE '2026-10-26', 1);
INSERT INTO Meal VALUES (2, 1, 'Breakfast', DATE '2026-10-27', 2);
INSERT INTO Meal VALUES (3, 1, 'Lunch', DATE '2026-10-28', 3);
INSERT INTO Meal VALUES (4, 1, 'Dessert', DATE '2026-10-29', 4);
INSERT INTO Meal VALUES (5, 1, 'Dinner', DATE '2026-10-30', 5);

INSERT INTO ShoppingItem VALUES (1, 1, 'Egg', 6);
INSERT INTO ShoppingItem VALUES (1, 2, 'Milk', 1000);
INSERT INTO ShoppingItem VALUES (1, 3, 'Tomato', 4);
INSERT INTO ShoppingItem VALUES (2, 1, 'Milk', 1000);
INSERT INTO ShoppingItem VALUES (2, 2, 'Egg', 12);
INSERT INTO ShoppingItem VALUES (3, 1, 'Chicken', 500);
INSERT INTO ShoppingItem VALUES (3, 2, 'Rice', 1000);
INSERT INTO ShoppingItem VALUES (4, 1, 'Tomato', 4);
INSERT INTO ShoppingItem VALUES (4, 2, 'Onion', 3);
INSERT INTO ShoppingItem VALUES (5, 1, 'Rice', 2000);

INSERT INTO PhysicalStore VALUES
(1, 'UBC Branch', 'University Blvd', 6000, 1,
'V6T 1Z4', '08:00-22:00');
INSERT INTO PhysicalStore VALUES
(2, 'East Vancouver Branch', 'Hastings St', 7000, 1,
'V5K 0A1', '07:00-23:00');
INSERT INTO PhysicalStore VALUES
(3, 'Downtown Branch', 'Granville St', 8000, 1,
'V6B 1A1', '09:00-21:00');
INSERT INTO PhysicalStore VALUES
(4, 'Cambie Branch', 'Cambie St', 9000, 1,
'V5Z 1A1', '08:00-21:00');
INSERT INTO PhysicalStore VALUES
(5, 'Robson Branch', 'Robson St', 10000, 1,
'V6E 1A1', '08:00-22:00');

INSERT INTO OnlineStore VALUES (6, 'https://freshcart.example', 5.00, 30.00);
INSERT INTO OnlineStore VALUES (7, 'https://quickgrocer.example', 3.50, 25.00);
INSERT INTO OnlineStore VALUES (8, 'https://dailybasket.example', 4.00, 40.00);
INSERT INTO OnlineStore VALUES (9, 'https://greendelivery.example', 6.00, 35.00);
INSERT INTO OnlineStore VALUES (10, 'https://foodexpress.example', 2.50, 20.00);

INSERT INTO Sell VALUES (1, 'Egg', 0.50);
INSERT INTO Sell VALUES (1, 'Milk', 0.25);
INSERT INTO Sell VALUES (2, 'Milk', 0.30);
INSERT INTO Sell VALUES (2, 'Egg', 0.45);
INSERT INTO Sell VALUES (3, 'Rice', 0.50);
INSERT INTO Sell VALUES (3, 'Cheese', 0.08);
INSERT INTO Sell VALUES (4, 'Tomato', 1.20);
INSERT INTO Sell VALUES (4, 'Onion', 0.80);
INSERT INTO Sell VALUES (5, 'Chicken', 1.50);
INSERT INTO Sell VALUES (5, 'Potato', 1.00);

INSERT INTO Require VALUES (1, 'Egg', 2);
INSERT INTO Require VALUES (1, 'Rice', 200);
INSERT INTO Require VALUES (1, 'Onion', 1);
INSERT INTO Require VALUES (2, 'Tomato', 1);
INSERT INTO Require VALUES (2, 'Egg', 3);
INSERT INTO Require VALUES (3, 'Chicken', 300);
INSERT INTO Require VALUES (3, 'Rice', 200);
INSERT INTO Require VALUES (3, 'Onion', 1);
INSERT INTO Require VALUES (4, 'Milk', 500);
INSERT INTO Require VALUES (4, 'Rice', 150);
INSERT INTO Require VALUES (5, 'Tomato', 3);
INSERT INTO Require VALUES (5, 'Chicken', 300);

-- Q8: repeated ingredients across household 1 shopping lists
INSERT INTO ShoppingList
    (list_id, name, create_date, status, household_id)
VALUES
    (6, 'Midweek Restock', DATE '2026-10-28', 'Active', 1);

INSERT INTO ShoppingList
    (list_id, name, create_date, status, household_id)
VALUES
    (7, 'Weekend Restock', DATE '2026-10-31', 'Active', 1);

INSERT INTO ShoppingItem
    (list_id, item_num, ingredient_name, quantity)
VALUES (6, 1, 'Egg', 6);

INSERT INTO ShoppingItem
    (list_id, item_num, ingredient_name, quantity)
VALUES (6, 2, 'Milk', 1000);

INSERT INTO ShoppingItem
    (list_id, item_num, ingredient_name, quantity)
VALUES (7, 1, 'Egg', 12);

-- Q9: two most-used recipes tied above the remaining recipes
INSERT INTO Meal
    (plan_id, meal_num, type, meal_date, recipe_id)
VALUES (1, 2, 'Lunch', DATE '2026-10-27', 1);

INSERT INTO Meal
    (plan_id, meal_num, type, meal_date, recipe_id)
VALUES (2, 2, 'Dinner', DATE '2026-10-28', 2);

COMMIT;