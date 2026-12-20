# Team 10 API integration guide

This guide documents the project APIs and browser controls for all ten query categories, including dynamic projection with database-discovered tables and columns. The integrated GUI has been manually tested against Oracle on pender for Q1-Q10. Additional browser checks verified duplicate-key errors, empty search results, household switching, projection column validation, and automatic notification dismissal.

## Connecting from the GUI

Use relative URLs when the GUI is served by this Express app. The startup script can change the port, so do not hardcode a port in frontend JavaScript.

```js
const response = await fetch(`/recipes/${recipeID}/ingredients`);
const result = await response.json();

if (!response.ok || !result.success) {
    throw new Error(result.message || 'Request failed');
}

// Populate the ingredient table from result.data.
for (const row of result.data) {
    console.log(row.INGREDIENT_NAME, row.REQUIRED_QUANTITY, row.UNIT);
}
```

For POST and PATCH requests, send `Content-Type: application/json` and serialize the body with `JSON.stringify()`.

```js
const response = await fetch('/stock-items/search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
        conditions: [
            { column: 'household_id', operator: '=', value: 1 },
            { column: 'ingredient_name', operator: '=', value: 'Egg', connector: 'AND' }
        ]
    })
});
const result = await response.json();
```

Request field names and response field names are case-sensitive. Request fields such as `householdID` use the spelling shown below. Query result properties such as `HOUSEHOLD_ID` are uppercase.

## Route overview

| Method | URL | Function | Purpose |
| --- | --- | --- | --- |
| GET | `/recipes/:recipeID/ingredients` | `viewRecipeDetails` | Recipe ingredient requirements; JOIN |
| GET | `/households/:householdID/stock-summary` | `getStockStatus` | Stock totals and earliest expiration; GROUP BY |
| GET | `/households/:householdID/frequent-purchases` | `getFrequentPurchases` | Ingredients appearing at least twice; HAVING |
| GET | `/recipes/popular` | `findPopularRecipes` | Most-used recipes; nested aggregation |
| GET | `/households/:householdID/available-recipes` | `findAvailableRecipes` | Recipes with all ingredient types present; division |
| POST | `/stock-items/search` | `searchStockItems` | Filter stock rows; selection |
| POST | `/stock-items/view` | `customizeStockView` | Choose stock columns; projection |
| POST | `/stock-items` | `addStockItem` | Insert a stock batch |
| PATCH | `/stock-items/:householdID/:batchNum` | `editStockItem` | Update a stock batch |
| DELETE | `/shopping-lists/:listID` | `deleteShoppingList` | Delete a shopping list and its items |
| GET | `/projection/tables` | `getProjectionTables` | Discover tables for projection |
| GET | `/projection/tables/:tableName/columns` | `getProjectionColumns` | Discover columns of a selected table |
| POST | `/projection` | `projectTable` | Project selected columns from a selected table |
| GET | `/ingredients` | `getIngredients` | Ingredient names and units for stock forms |
| GET | `/households/:householdID/storage-locations` | `getStorageLocations` | Storage locations belonging to a household |
| GET | `/households/:householdID/shopping-lists` | `getShoppingLists` | Household shopping lists with delete actions |

## Shared responses and validation

Successful queries return HTTP 200 with an array:

```json
{"success":true,"data":[]}
```

An empty array is a successful query with no matching rows. Collection queries do not separately check whether a supplied recipe or household exists. For example, a missing recipe and a recipe with no ingredient requirements can both produce an empty ingredient list.

Successful creation returns HTTP 201. Successful update and deletion return HTTP 200. These three routes currently return:

```json
{"success":true}
```

Application error responses use:

```json
{"success":false,"message":"Stock item not found"}
```

| Status | Meaning |
| --- | --- |
| 400 | Invalid input, or a missing referenced household, ingredient or storage location on a write |
| 404 | No target stock batch to update, or no shopping list to delete |
| 409 | Duplicate primary/unique key, or a foreign-key dependency preventing deletion |
| 500 | An unclassified database or server error |

The shared database-error classifier is used by the INSERT, UPDATE and DELETE routes. It maps Oracle error numbers `1` to 409, `2291` to 400, and `2292` to 409. Other Oracle errors still fall back to 500. Raw database errors are logged on the server; the response contains an application message.

These JSON examples describe application route responses. Express currently has no custom JSON handler for malformed JSON bodies, so a JSON parsing error may return a different body format. Frontend requests should send valid JSON.

- URL IDs must convert to positive safe integers.
- Stock creation requires numeric `householdID` and `batchNum` fields that are positive safe integers.
- JSON numbers must be numbers: use `1`, not `"1"`.
- Date inputs use a real calendar date in `YYYY-MM-DD` format.
- Query dates currently return full ISO timestamp strings, for example `2026-12-15T07:00:00.000Z`. Coordinate calendar-date display in the GUI; the API does not currently return date-only strings.
- Query row order is not guaranteed unless its SQL includes ORDER BY. If a fixed order is required, add ORDER BY in the backend query; the project specification does not permit client-side result filtering or sorting.

## 1. Recipe ingredient requirements

`GET /recipes/:recipeID/ingredients`

Example: `/recipes/1/ingredients`

Response properties per row:

| Property | Meaning |
| --- | --- |
| `INGREDIENT_NAME` | Ingredient name |
| `REQUIRED_QUANTITY` | Quantity required by the recipe |
| `UNIT` | Ingredient measurement unit |

With the seed data, recipe 1 returns Egg / 2 / piece, Rice / 200 / g, and Onion / 1 / piece.

This route returns ingredient requirements, not recipe instructions, preparation time or difficulty.

## 2. Household stock summary

`GET /households/:householdID/stock-summary`

Example: `/households/3/stock-summary`

| Property | Meaning |
| --- | --- |
| `INGREDIENT_NAME` | Ingredient name |
| `TOTAL_QUANTITY` | Sum across the household's batches of this ingredient |
| `UNIT` | Measurement unit |
| `EARLIEST_EXP_DATE` | Earliest non-null expiration date; null if all dates in the group are null |

Seed household 3 returns Chicken / 1500 g, Rice / 1000 g, and Onion / 3 piece. Stock is not filtered for expiration before aggregation.

## 3. Frequent shopping ingredients

`GET /households/:householdID/frequent-purchases`

| Property | Meaning |
| --- | --- |
| `INGREDIENT_NAME` | Ingredient name |
| `TIMES_APPEARED` | Number of shopping-item rows for this ingredient in this household |

Only ingredients with at least two matching shopping-item rows are returned. The count is not restricted to completed lists, and two occurrences within one list also count as two. It is not a count of distinct lists or confirmed purchases.

With the current seed data, household 1 returns Egg / 3 and Milk / 2. Tomato appears once and is excluded by HAVING. Household 3 returns an empty array.
## 4. Most-used recipes

`GET /recipes/popular`

No request body or parameters.

| Property | Meaning |
| --- | --- |
| `NAME` | Recipe name |
| `RECIPE_ID` | Recipe ID |
| `TIMES_USED` | Number of Meal rows referencing this recipe |

This ranking covers all households and returns every recipe tied for the highest count. It excludes recipes with no Meal references. It returns names, IDs and counts, ordered by recipe name.

With the current seed data, Fried Rice (recipe 1) and Tomato Omelette (recipe 2) tie at two uses each. Recipes 3, 4 and 5 each have one use and are excluded from the result.

## 5. Recipes with all ingredient types present

`GET /households/:householdID/available-recipes`

| Property | Meaning |
| --- | --- |
| `RECIPE_ID` | Recipe ID |
| `NAME` | Recipe name |

The query checks whether every ingredient name required by the recipe exists in the household's StockItem rows. It does not check available quantity, zero quantity, or expiration. A recipe with no Require rows satisfies this condition as well.

Seed household 1 returns recipe 2, Tomato Omelette. Seed household 2 returns no matches.

## 6. Filter stock rows

`POST /stock-items/search`

Request body:

```json
{
  "conditions": [
    {"column":"household_id","operator":"=","value":1},
    {"column":"ingredient_name","operator":"=","value":"Egg","connector":"AND"}
  ]
}
```

Each condition contains `column`, `operator` and `value`. For the second and subsequent conditions, `connector` joins that condition to the previous expression; it defaults to `AND` when omitted.

| Column | JSON value type |
| --- | --- |
| `household_id` | Finite number |
| `batch_num` | Finite number |
| `quantity` | Finite number |
| `exp_date` | Valid `YYYY-MM-DD` string |
| `ingredient_name` | String |
| `location_name` | String |
| `location_type` | String |

Operators: `=`, `!=`, `<`, `<=`, `>`, `>=`. Connectors: `AND`, `OR`.

Conditions form a flat SQL expression with normal SQL precedence: AND is evaluated before OR. Arbitrary parenthesized grouping is not supported. Search numeric values are comparison operands; they are not restricted to positive integers as creation IDs are.

An empty `conditions` array returns all stock rows. Include a household condition when the GUI should restrict results to a household. When mixing AND and OR, ensure the full expression implements the intended household filter.

Rows contain all seven stock columns, as uppercase properties: `HOUSEHOLD_ID`, `BATCH_NUM`, `QUANTITY`, `EXP_DATE`, `INGREDIENT_NAME`, `LOCATION_NAME`, `LOCATION_TYPE`.

## 7. Choose stock columns using the legacy route

For the Q5 GUI, use the dynamic projection APIs documented below. This existing StockItem-only route remains available for compatibility.

`POST /stock-items/view`

Request body:

```json
{"columns":["ingredient_name","quantity"]}
```

`columns` must be a non-empty array containing names from the seven stock columns listed in section 6. Results contain only the requested columns, as uppercase properties.

The query uses SELECT DISTINCT: identical combinations of selected values are returned once. Selecting only `ingredient_name` produces eight distinct names with the seed data; selecting `ingredient_name` and `quantity` produces fifteen distinct combinations.

This route currently queries stock across all households. It does not accept search conditions or a household parameter. Selection and projection are separate routes.

## 8. Create stock

`POST /stock-items`

Request body:

```json
{
  "householdID": 1,
  "batchNum": 9001,
  "quantity": 6,
  "expDate": "2026-12-10",
  "ingredientName": "Egg",
  "locationName": "Main Fridge",
  "locationType": "Refrigerator"
}
```

All seven fields are required by this API. `batchNum` is supplied by the caller; it is not generated automatically. The pair `(householdID, batchNum)` must be unique.

`quantity` must be a finite number greater than or equal to zero and less than 100000000. The database stores quantity with two decimal places. Supply quantities at the intended storage precision.

The API accepts non-blank strings with maximum lengths of 100 for `ingredientName`, 100 for `locationName`, and 50 for `locationType`. Their values must match existing database records; the named storage location and type must belong to the supplied household. The controller does not automatically trim input before storing or matching it.

Success: HTTP 201 with `{"success":true}`. Do not automatically retry creation without checking the outcome; repeating the same key produces a conflict.

Batch 9001 is an example test ID. Check that it is unused before reusing it; a previous test may have left the batch in the database.

## 9. Update stock

`PATCH /stock-items/:householdID/:batchNum`

Example: `/stock-items/1/9001`

Request body:

```json
{"changes":{"quantity":3,"expDate":"2026-12-20"}}
```

`changes` must be a non-empty object. Allowed keys are `quantity`, `expDate`, `ingredientName`, `locationName`, and `locationType`, using the value validation rules from creation. Omitted fields keep their existing values. Household ID and batch number cannot be changed through this body.

Changing storage location fields must leave a valid combination of household, location name and location type.

Success: HTTP 200 with `{"success":true}`. An absent target batch returns HTTP 404 with message `Stock item not found`.

## 10. Delete a shopping list

`DELETE /shopping-lists/:listID`

No body. This route deletes an entire shopping list. Its ShoppingItem rows are deleted by the database's ON DELETE CASCADE rule.

Success: HTTP 200 with `{"success":true}`. An absent list returns HTTP 404 with message `Shopping list not found`.

The GUI cascade test deleted seed list 7 and verified that its ShoppingItem row disappeared while other lists' items remained. Running sql/init.sql restores the original seed instance, including this list.

## Verified behavior

- Browser tests exercised Q1-Q10 on pender with the user's Oracle account.
- Stock insertion, single-field updates and multiple-field updates were confirmed by reading the batch back in View Stock.
- AND/OR search combinations and an empty search result matched the expected rows.
- Projection displayed only selected columns, rejected an empty column selection and updated the available columns when switching between STOCKITEM and RECIPE.
- Recipe ingredients, household stock totals and earliest expiry dates, HAVING results, tied most-planned recipes and division results matched the seeded examples.
- Deleting shopping list 7 removed its parent row and dependent ShoppingItem row while retaining unrelated rows.
- Household switching cleared stale stock/list results and closed the previous edit form.
- Duplicate-key insertion showed the expected error without overwriting the original batch; success/error notifications were confirmed to disappear after approximately six seconds.
- Earlier API-only checks covered missing update/delete targets (404), an invalid numeric search value (400), and a missing ingredient reference (400).
- The 2292 dependency classification is configured but was not exercised by these tests; this project's list deletion normally cascades to its items.

Each member needs the schema and seed data in the Oracle account selected by their own `.env`. Pulling source code does not initialize that account. `sql/init.sql` drops and recreates the project tables, so it is a reset operation rather than a normal server startup step.

The ten project-operation routes cover the required database operations. Household and recipe lookup routes are documented below. Ingredient, storage-location and shopping-list lookup routes are included below. Legacy DemoTable routes are outside this guide.

These checks cover the tested workflows and representative errors, rather than every possible input combination. Keep the existing uppercase query properties and JSON envelopes when changing GUI calls, and coordinate contract changes before changing either side.

## Dropdown lookup routes

### GET /households

No request body or parameters.

Returns all households for the household dropdown.

| Property | Meaning |
| --- | --- |
| `HOUSEHOLD_ID` | Household ID |
| `NAME` | Household name |

Results are ordered by name, then household ID.

### GET /recipes

No request body or parameters.

Returns all recipes for the recipe dropdown.

| Property | Meaning |
| --- | --- |
| `RECIPE_ID` | Recipe ID |
| `NAME` | Recipe name |

Results are ordered by name, then recipe ID.

Both routes return HTTP 200 with `{"success":true,"data":[...]}`.
An empty result returns `{"success":true,"data":[]}`.

Database failures return HTTP 500 with `success: false` and a message.

## Stock form and shopping-list lookups

`GET /ingredients` returns `{success: true, data: [...]}` with `NAME` and `UNIT`, ordered by ingredient name.

`GET /households/:householdID/storage-locations` returns `NAME` and `TYPE`, ordered by name and type. The household ID is a positive integer and is bound in the SQL WHERE clause. The stock forms submit the selected name/type pair together.

`GET /households/:householdID/shopping-lists` returns `LIST_ID`, `NAME`, `CREATE_DATE`, `STATUS` and `HOUSEHOLD_ID`, ordered by list ID. The GUI uses `LIST_ID` for deletion and reloads this collection to verify that the list disappeared. Dependent ShoppingItem rows are deleted by the declared foreign key; use the Custom Data View for SHOPPINGITEM to verify that effect.

These collection routes return an empty array when no rows match, HTTP 400 for an invalid household ID, and HTTP 500 for a database failure. On a household change the GUI clears the previous household's lists and stock, closes the stock forms, and ignores older household query responses.

## Dynamic projection APIs for Q5

The GUI should load the table list, load the selected table's columns,
then submit the selected table and columns for projection.
Do not hardcode the table or column options.

### GET /projection/tables

Returns tables owned by the connected Oracle account, ordered by table name.
The list can include existing sample tables.

Response example:

```json
{
  "success": true,
  "data": [
    {"TABLE_NAME": "RECIPE"},
    {"TABLE_NAME": "STOCKITEM"},
    {"TABLE_NAME": "User"}
  ]
}
```

This example is abbreviated. Fetch this endpoint again when opening or
refreshing the projection view so newly created tables can appear.

### GET /projection/tables/:tableName/columns

Example: `/projection/tables/STOCKITEM/columns`

Returns columns ordered by their position in the table.

Response example, abbreviated:

```json
{
  "success": true,
  "data": [
    {"COLUMN_NAME": "HOUSEHOLD_ID", "DATA_TYPE": "NUMBER"},
    {"COLUMN_NAME": "BATCH_NUM", "DATA_TYPE": "NUMBER"}
  ]
}
```

Use the exact names returned by the metadata APIs. Names are case-sensitive:
the quoted User table must be sent as `User`, not `USER`.
Use encodeURIComponent(tableName) when constructing the URL.

### POST /projection

Request body:

```json
{
  "tableName": "STOCKITEM",
  "columns": ["INGREDIENT_NAME", "QUANTITY"]
}
```

Both tableName and column names must exactly match the metadata responses.
columns must be a nonempty array of distinct column names belonging to
the selected table.

Success returns HTTP 200 with `{"success":true,"data":[...]}`.
Each result row contains only the selected columns.
SELECT DISTINCT removes duplicate combinations of selected values.
An empty table returns `{"success":true,"data":[]}`.
Result row order is not guaranteed.

The backend validates identifiers against live Oracle metadata and quotes
them before constructing the projection SQL.

### Errors and verification

Invalid or missing table names, invalid columns, empty column selections
and duplicate column selections return HTTP 400 with
`{"success":false,"message":"..."}`.
Unexpected database errors return HTTP 500 with the same error envelope.

Backend tests passed for StockItem, Recipe and the quoted User table,
as well as empty selections, invalid columns, missing tables and duplicate
column selections. A temporary four-column table created while the server
was running appeared in the table list, exposed its columns and supported
projection without restarting the server. The test table was subsequently
removed.

The Custom Data View GUI was checked with STOCKITEM and RECIPE, including changing the selected table, displaying only selected columns and rejecting an empty column selection. Use a relation with at least four attributes for the projection demonstration.
