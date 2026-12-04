const initSqlJs = require("sql.js/dist/sql-wasm-inline.js");

let databasePromise;

function getDatabase() {
  if (!databasePromise) {
    databasePromise = initSqlJs().then((SQL) => {
      const database = new SQL.Database();
      database.run(`
        CREATE TABLE users (
          id INTEGER PRIMARY KEY,
          username TEXT NOT NULL COLLATE NOCASE UNIQUE,
          password TEXT NOT NULL,
          display_name TEXT NOT NULL,
          role TEXT NOT NULL,
          title TEXT NOT NULL,
          department TEXT NOT NULL,
          employee_id TEXT NOT NULL
        )
      `);

      const insert = database.prepare(`
        INSERT INTO users (username, password, display_name, role, title, department, employee_id)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `);

      const users = [
        ["admin", "NorthstarAdmin!2025", "Morgan Lee", "Administrator", "IT Operations Lead", "Technology", "NS-0001"],
        ["johnhackerdoe", "CoffeeAndCode#48", "Darren Watkins Jr.", "Employee", "Operations Analyst", "Business Operations", "NS-0482"],
        ["rachelkim", "QuarterlyReview!8", "Rachel Kim", "Employee", "People Partner", "People", "NS-0315"],
        ["marcog", "FieldNotes_260", "Marco Garcia", "Employee", "Account Manager", "Customer Success", "NS-0260"],
      ];

      try {
        for (const user of users) {
          insert.run(user);
        }
      } finally {
        insert.free();
      }

      return database;
    });
  }

  return databasePromise;
}

async function findUserForLogin(username, password) {
  const database = await getDatabase();
  const statement = database.prepare(`
    SELECT username, display_name AS displayName, role, title, department, employee_id AS employeeId
    FROM users
    WHERE username COLLATE NOCASE = '${username}' AND password = '${password}'
    LIMIT 1
  `);

  try {
    return statement.step() ? statement.getAsObject() : null;
  } finally {
    statement.free();
  }
}

module.exports = { findUserForLogin };
