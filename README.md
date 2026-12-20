# CPSC 304 GROUP 10

Household Food Manager

REPOSITORY https://github.students.cs.ubc.ca/CPSC304-2026W-T1/team_10 Application revision verified: 2735676

RUNTIME AND STARTUP The application uses the course Node.js/Express starter and the department Oracle database. Run it from the repository root on an undergraduate server such as pender:

```bash
sh ./remote-start.sh
```

The script configures the shared course Node modules and Oracle libraries. Wait for both "Server running at `http://localhost:<port>/`" and "Connection pool started". Keep that terminal open while using the app.

Forward the printed port through the VS Code Ports panel. Open the displayed local forwarded address; its port may differ from the remote port. The startup script starts at port 49162 and tries additional ports when needed, so use the current output rather than assuming a fixed address.

DATABASE CONFIGURATION Each member uses their own Oracle account. Create a private .env file in the repository root using these keys and your own credentials:

```dotenv
PORT=49162
ORACLE_USER=<your_oracle_username>
ORACLE_PASS=<your_oracle_password>
ORACLE_HOST=dbhost.students.cs.ubc.ca
ORACLE_PORT=1522
ORACLE_DBNAME=stu
```

Do not commit .env or database credentials. remote-start.sh updates PORT, ORACLE_HOST and ORACLE_PORT. Pulling source or starting the server does not create or populate the project tables.

DATABASE INITIALIZATION sql/init.sql is the single schema and seed script. From the repository root:

```bash
sqlplus /nolog
CONNECT <oracle_username>@"dbhost.students.cs.ubc.ca:1522/stu"
```

Enter the password when SQL*Plus prompts, then run:

```sql
@sql/init.sql
EXIT
```

The script drops and recreates all 17 project tables, then loads the seed instance. Run it in the intended test account. A DROP for a nonexistent table can report ORA-00942 on the first run; investigate CREATE or INSERT errors. The script can be rerun to restore the initialized data instance.

BROWSER VERIFICATION All ten query categories were manually checked against Oracle on pender: stock insertion; single- and multiple-field updates; shopping-list deletion and child-row cascade; AND/OR selection; projection; recipe ingredient joins; GROUP BY; HAVING; nested aggregation; and division.

Additional browser checks covered duplicate-key rejection without overwriting the existing stock batch, empty search results, household switching, projection with no selected columns, switching projected tables, and notification dismissal after approximately six seconds.

Q5 loads table and column choices from live Oracle metadata. Click Load Tables to refresh the available tables after creating a table in the same Oracle account. Select a table to load its columns, choose the attributes to display, and click View. The server does not need to restart for metadata discovery.

TEST DATA AND QUERY MEANING The report's seed tables describe the expected instance after sql/init.sql, not the modified state left by interactive testing. The guided GUI test created household 1 batch 9001, updated it to Rice / 8 / Kitchen Cabinet / Pantry, and deleted shopping list 7 with its dependent item. Rerunning sql/init.sql removes that test batch and restores the deleted seed list and item.

Before these mutations, the seed checks were: - Household 3: Chicken 1500 g, Rice 1000 g, Onion 3 piece. - Household 1 repeated shopping ingredients: Egg 3 and Milk 2. - Most-planned recipes: Fried Rice and Tomato Omelette, tied at 2 each. - Household 3 ingredient matching: Chicken Rice Bowl.

Repeated shopping ingredients count ShoppingItem rows across all list statuses; they do not measure confirmed purchases or distinct lists. Recipe matching checks ingredient-name presence, without checking quantities or expiry.

REFRESHING AND DEMO VERSION After frontend edits, force-reload the browser. After backend edits, stop the server and run remote-start.sh again, then check the newly printed port. Keep the submitted application revision unchanged until the demo and use Git status/log/diff to show which version is running.

ACKNOWLEDGMENT The application is based on the official CPSC 304 Node.js and Oracle starter. Original starter comments and package attribution are retained. API.md documents the project's request fields, response properties and error handling. The final Milestone 4 report contains the schema comparison, SQL and source locations.
