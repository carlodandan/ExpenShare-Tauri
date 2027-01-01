use crate::db::DbState;
use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};
use tauri::State;

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct Category {
    pub id: i64,
    pub name: String,
    #[serde(rename = "type")]
    pub kind: String,
    pub is_active: i64,
    pub sort_order: i64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ExpenseTx {
    pub id: i64,
    pub category_id: i64,
    pub amount_minor: i64,
    pub description: String,
    pub date: String,
    pub created_at: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CategoryWithTotals {
    #[serde(flatten)]
    pub category: Category,
    pub total_minor: i64,
    pub transactions: Vec<ExpenseTx>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ExpenseRecord {
    pub id: i64,
    pub category_id: i64,
    pub amount_minor: i64,
    pub description: String,
    pub date: String,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExpensePayload {
    pub category_id: Option<i64>,
    pub amount_minor: Option<i64>,
    pub description: Option<String>,
    pub date: Option<String>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SetFixedPayload {
    pub category_id: i64,
    pub amount_minor: i64,
    pub month: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateCategoryPayload {
    pub name: String,
    #[serde(rename = "type")]
    pub kind: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateCategoryPayload {
    pub name: Option<String>,
    #[serde(rename = "type")]
    pub kind: Option<String>,
    pub is_active: Option<i64>,
}

fn validate(payload: &ExpensePayload) -> Result<(), String> {
    if payload.category_id.is_none() {
        return Err("Category is required.".into());
    }
    match payload.amount_minor {
        Some(v) if v > 0 => {}
        _ => return Err("Amount must be greater than zero.".into()),
    }
    match &payload.date {
        Some(d)
            if !d.is_empty()
                && chrono::NaiveDate::parse_from_str(&d[..10.min(d.len())], "%Y-%m-%d").is_ok() => {
        }
        _ => return Err("A valid date is required.".into()),
    }
    Ok(())
}

pub fn list_categories_impl(conn: &Connection) -> Result<Vec<Category>, String> {
    let mut stmt = conn
        .prepare(
            "SELECT id, name, type, is_active, sort_order FROM expense_categories
             WHERE is_active = 1 ORDER BY sort_order ASC, id ASC",
        )
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map([], |row| {
            Ok(Category {
                id: row.get(0)?,
                name: row.get(1)?,
                kind: row.get(2)?,
                is_active: row.get(3)?,
                sort_order: row.get(4)?,
            })
        })
        .map_err(|e| e.to_string())?;
    rows.collect::<Result<Vec<_>, _>>()
        .map_err(|e| e.to_string())
}

pub fn list_all_categories_impl(conn: &Connection) -> Result<Vec<Category>, String> {
    let mut stmt = conn
        .prepare(
            "SELECT id, name, type, is_active, sort_order FROM expense_categories
             ORDER BY is_active DESC, sort_order ASC, id ASC",
        )
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map([], |row| {
            Ok(Category {
                id: row.get(0)?,
                name: row.get(1)?,
                kind: row.get(2)?,
                is_active: row.get(3)?,
                sort_order: row.get(4)?,
            })
        })
        .map_err(|e| e.to_string())?;
    rows.collect::<Result<Vec<_>, _>>()
        .map_err(|e| e.to_string())
}

fn get_category_by_id(conn: &Connection, id: i64) -> Result<Category, String> {
    conn.query_row(
        "SELECT id, name, type, is_active, sort_order FROM expense_categories WHERE id = ?1",
        params![id],
        |row| {
            Ok(Category {
                id: row.get(0)?,
                name: row.get(1)?,
                kind: row.get(2)?,
                is_active: row.get(3)?,
                sort_order: row.get(4)?,
            })
        },
    )
    .map_err(|_| "Category not found.".to_string())
}

pub fn create_category_impl(
    conn: &Connection,
    payload: &CreateCategoryPayload,
) -> Result<Category, String> {
    let trimmed = payload.name.trim();
    if trimmed.is_empty() {
        return Err("Category name is required.".into());
    }
    if payload.kind != "fixed" && payload.kind != "repeatable" {
        return Err("Category type must be 'fixed' or 'repeatable'.".into());
    }

    let dup: i64 = conn
        .query_row(
            "SELECT COUNT(*) FROM expense_categories WHERE LOWER(name) = LOWER(?1)",
            params![trimmed],
            |row| row.get(0),
        )
        .map_err(|e| e.to_string())?;
    if dup > 0 {
        return Err(format!("A category named \"{trimmed}\" already exists."));
    }

    let max_order: i64 = conn
        .query_row(
            "SELECT COALESCE(MAX(sort_order), 0) FROM expense_categories",
            [],
            |row| row.get(0),
        )
        .map_err(|e| e.to_string())?;

    conn.execute(
        "INSERT INTO expense_categories (name, type, is_active, sort_order) VALUES (?1, ?2, 1, ?3)",
        params![trimmed, payload.kind, max_order + 1],
    )
    .map_err(|e| e.to_string())?;

    get_category_by_id(conn, conn.last_insert_rowid())
}

pub fn update_category_impl(
    conn: &Connection,
    id: i64,
    payload: &UpdateCategoryPayload,
) -> Result<Category, String> {
    let existing = get_category_by_id(conn, id)?;

    let next_name = match &payload.name {
        Some(n) => {
            let trimmed = n.trim();
            if trimmed.is_empty() {
                return Err("Category name cannot be empty.".into());
            }
            let dup: i64 = conn
                .query_row(
                    "SELECT COUNT(*) FROM expense_categories WHERE LOWER(name) = LOWER(?1) AND id != ?2",
                    params![trimmed, id],
                    |row| row.get(0),
                )
                .map_err(|e| e.to_string())?;
            if dup > 0 {
                return Err(format!("A category named \"{trimmed}\" already exists."));
            }
            trimmed.to_string()
        }
        None => existing.name.clone(),
    };

    let next_kind = match &payload.kind {
        Some(k) => {
            if k != "fixed" && k != "repeatable" {
                return Err("Category type must be 'fixed' or 'repeatable'.".into());
            }
            k.clone()
        }
        None => existing.kind.clone(),
    };

    let next_active = match payload.is_active {
        Some(a) => if a == 0 { 0 } else { 1 },
        None => existing.is_active,
    };

    // Ensure at least one active repeatable category remains for Add Expense, Goals & Extra Budget.
    let was_active_repeatable = existing.is_active == 1 && existing.kind == "repeatable";
    let will_be_active_repeatable = next_active == 1 && next_kind == "repeatable";
    if was_active_repeatable && !will_be_active_repeatable {
        let other_active_repeatables: i64 = conn
            .query_row(
                "SELECT COUNT(*) FROM expense_categories WHERE is_active = 1 AND type = 'repeatable' AND id != ?1",
                params![id],
                |row| row.get(0),
            )
            .map_err(|e| e.to_string())?;
        if other_active_repeatables == 0 {
            return Err("At least one active repeatable category is required.".into());
        }
    }

    conn.execute(
        "UPDATE expense_categories
         SET name = ?1, type = ?2, is_active = ?3, updated_at = datetime('now')
         WHERE id = ?4",
        params![next_name, next_kind, next_active, id],
    )
    .map_err(|e| e.to_string())?;

    get_category_by_id(conn, id)
}

pub fn reorder_categories_impl(conn: &Connection, ordered_ids: &[i64]) -> Result<Vec<Category>, String> {
    conn.execute_batch("BEGIN").map_err(|e| e.to_string())?;
    for (idx, id) in ordered_ids.iter().enumerate() {
        if let Err(e) = conn.execute(
            "UPDATE expense_categories SET sort_order = ?1, updated_at = datetime('now') WHERE id = ?2",
            params![(idx as i64) + 1, id],
        ) {
            let _ = conn.execute_batch("ROLLBACK");
            return Err(e.to_string());
        }
    }
    conn.execute_batch("COMMIT").map_err(|e| e.to_string())?;
    list_all_categories_impl(conn)
}

pub fn list_for_month_impl(
    conn: &Connection,
    month: &str,
) -> Result<Vec<CategoryWithTotals>, String> {
    // Include active categories plus any archived category that already has expenses in this month
    // so historical monthly ledgers always reconcile with Total Expenses.
    let mut cat_stmt = conn
        .prepare(
            "SELECT id, name, type, is_active, sort_order FROM expense_categories
             WHERE is_active = 1
                OR EXISTS (
                    SELECT 1 FROM expenses e
                    WHERE e.category_id = expense_categories.id
                      AND substr(e.date, 1, 7) = ?1
                )
             ORDER BY is_active DESC, sort_order ASC, id ASC",
        )
        .map_err(|e| e.to_string())?;
    let categories = cat_stmt
        .query_map(params![month], |row| {
            Ok(Category {
                id: row.get(0)?,
                name: row.get(1)?,
                kind: row.get(2)?,
                is_active: row.get(3)?,
                sort_order: row.get(4)?,
            })
        })
        .map_err(|e| e.to_string())?
        .collect::<Result<Vec<_>, _>>()
        .map_err(|e| e.to_string())?;
    let mut out = Vec::with_capacity(categories.len());

    for category in categories {
        let total_minor: i64 = conn
            .query_row(
                "SELECT COALESCE(SUM(amount_minor), 0) FROM expenses
                 WHERE category_id = ?1 AND substr(date, 1, 7) = ?2",
                params![category.id, month],
                |row| row.get(0),
            )
            .map_err(|e| e.to_string())?;

        let mut stmt = conn
            .prepare(
                "SELECT id, category_id, amount_minor, description, date, created_at
                 FROM expenses WHERE category_id = ?1 AND substr(date, 1, 7) = ?2
                 ORDER BY date ASC, id ASC",
            )
            .map_err(|e| e.to_string())?;
        let transactions = stmt
            .query_map(params![category.id, month], |row| {
                Ok(ExpenseTx {
                    id: row.get(0)?,
                    category_id: row.get(1)?,
                    amount_minor: row.get(2)?,
                    description: row.get(3)?,
                    date: row.get(4)?,
                    created_at: row.get(5)?,
                })
            })
            .map_err(|e| e.to_string())?
            .collect::<Result<Vec<_>, _>>()
            .map_err(|e| e.to_string())?;

        out.push(CategoryWithTotals {
            category,
            total_minor,
            transactions,
        });
    }

    Ok(out)
}

pub fn total_for_month_impl(conn: &Connection, month: &str) -> Result<i64, String> {
    conn.query_row(
        "SELECT COALESCE(SUM(amount_minor), 0) FROM expenses WHERE substr(date, 1, 7) = ?1",
        params![month],
        |row| row.get(0),
    )
    .map_err(|e| e.to_string())
}

pub fn total_all_time_impl(conn: &Connection) -> Result<i64, String> {
    conn.query_row(
        "SELECT COALESCE(SUM(amount_minor), 0) FROM expenses",
        [],
        |row| row.get(0),
    )
    .map_err(|e| e.to_string())
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BreakdownRow {
    pub name: String,
    pub total_minor: i64,
}

pub fn breakdown_all_time_impl(conn: &Connection) -> Result<Vec<BreakdownRow>, String> {
    let mut stmt = conn
        .prepare(
            "SELECT expense_categories.name, COALESCE(SUM(expenses.amount_minor), 0) AS totalMinor
             FROM expense_categories
             LEFT JOIN expenses ON expenses.category_id = expense_categories.id
             GROUP BY expense_categories.id
             HAVING expense_categories.is_active = 1 OR totalMinor > 0
             ORDER BY totalMinor DESC",
        )
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map([], |row| {
            Ok(BreakdownRow {
                name: row.get(0)?,
                total_minor: row.get(1)?,
            })
        })
        .map_err(|e| e.to_string())?;
    rows.collect::<Result<Vec<_>, _>>()
        .map_err(|e| e.to_string())
}

fn get_by_id(conn: &Connection, id: i64) -> Result<ExpenseRecord, String> {
    conn.query_row(
        "SELECT id, category_id, amount_minor, description, date, created_at, updated_at
         FROM expenses WHERE id = ?1",
        params![id],
        |row| {
            Ok(ExpenseRecord {
                id: row.get(0)?,
                category_id: row.get(1)?,
                amount_minor: row.get(2)?,
                description: row.get(3)?,
                date: row.get(4)?,
                created_at: row.get(5)?,
                updated_at: row.get(6)?,
            })
        },
    )
    .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn expenses_list_categories(state: State<DbState>) -> Result<Vec<Category>, String> {
    let conn = state.0.lock().map_err(|e| e.to_string())?;
    list_categories_impl(&conn)
}

#[tauri::command]
pub fn expenses_list_all_categories(state: State<DbState>) -> Result<Vec<Category>, String> {
    let conn = state.0.lock().map_err(|e| e.to_string())?;
    list_all_categories_impl(&conn)
}

#[tauri::command]
pub fn expenses_create_category(
    state: State<DbState>,
    payload: CreateCategoryPayload,
) -> Result<Category, String> {
    let conn = state.0.lock().map_err(|e| e.to_string())?;
    create_category_impl(&conn, &payload)
}

#[tauri::command]
pub fn expenses_update_category(
    state: State<DbState>,
    id: i64,
    payload: UpdateCategoryPayload,
) -> Result<Category, String> {
    let conn = state.0.lock().map_err(|e| e.to_string())?;
    update_category_impl(&conn, id, &payload)
}

#[tauri::command]
pub fn expenses_reorder_categories(
    state: State<DbState>,
    ordered_ids: Vec<i64>,
) -> Result<Vec<Category>, String> {
    let conn = state.0.lock().map_err(|e| e.to_string())?;
    reorder_categories_impl(&conn, &ordered_ids)
}

#[tauri::command]
pub fn expenses_list_for_month(
    state: State<DbState>,
    month: String,
) -> Result<Vec<CategoryWithTotals>, String> {
    let conn = state.0.lock().map_err(|e| e.to_string())?;
    list_for_month_impl(&conn, &month)
}

#[tauri::command]
pub fn expenses_create(
    state: State<DbState>,
    payload: ExpensePayload,
) -> Result<ExpenseRecord, String> {
    validate(&payload)?;
    let conn = state.0.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "INSERT INTO expenses (category_id, amount_minor, description, date) VALUES (?1, ?2, ?3, ?4)",
        params![
            payload.category_id.unwrap(),
            payload.amount_minor.unwrap(),
            payload.description.unwrap_or_default(),
            payload.date.unwrap()
        ],
    )
    .map_err(|e| e.to_string())?;
    get_by_id(&conn, conn.last_insert_rowid())
}

/// Fixed categories have a single value per month: this upserts that
/// month's row instead of appending, exactly like the original
/// setFixedForMonth in database/expenses.js.
#[tauri::command]
pub fn expenses_set_fixed_for_month(
    state: State<DbState>,
    payload: SetFixedPayload,
) -> Result<Option<ExpenseRecord>, String> {
    if payload.amount_minor < 0 {
        return Err("Amount must be zero or greater.".into());
    }
    let conn = state.0.lock().map_err(|e| e.to_string())?;
    let date = format!("{}-01", payload.month);
    let amount_minor = payload.amount_minor;

    let existing_id: Option<i64> = conn
        .query_row(
            "SELECT id FROM expenses WHERE category_id = ?1 AND substr(date, 1, 7) = ?2",
            params![payload.category_id, payload.month],
            |row| row.get(0),
        )
        .ok();

    if amount_minor == 0 {
        if let Some(id) = existing_id {
            conn.execute("DELETE FROM expenses WHERE id = ?1", params![id])
                .map_err(|e| e.to_string())?;
        }
        return Ok(None);
    }

    if let Some(id) = existing_id {
        conn.execute(
            "UPDATE expenses SET amount_minor = ?1, updated_at = datetime('now') WHERE id = ?2",
            params![amount_minor, id],
        )
        .map_err(|e| e.to_string())?;
        return Ok(Some(get_by_id(&conn, id)?));
    }

    conn.execute(
        "INSERT INTO expenses (category_id, amount_minor, description, date) VALUES (?1, ?2, '', ?3)",
        params![payload.category_id, amount_minor, date],
    )
    .map_err(|e| e.to_string())?;
    Ok(Some(get_by_id(&conn, conn.last_insert_rowid())?))
}

#[tauri::command]
pub fn expenses_update(
    state: State<DbState>,
    id: i64,
    payload: ExpensePayload,
) -> Result<ExpenseRecord, String> {
    validate(&payload)?;
    let conn = state.0.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "UPDATE expenses SET category_id = ?1, amount_minor = ?2, description = ?3, date = ?4,
         updated_at = datetime('now') WHERE id = ?5",
        params![
            payload.category_id.unwrap(),
            payload.amount_minor.unwrap(),
            payload.description.unwrap_or_default(),
            payload.date.unwrap(),
            id
        ],
    )
    .map_err(|e| e.to_string())?;
    get_by_id(&conn, id)
}

#[derive(Serialize)]
pub struct DeleteResult {
    pub id: i64,
}

#[tauri::command]
pub fn expenses_delete(state: State<DbState>, id: i64) -> Result<DeleteResult, String> {
    let conn = state.0.lock().map_err(|e| e.to_string())?;
    conn.execute("DELETE FROM expenses WHERE id = ?1", params![id])
        .map_err(|e| e.to_string())?;
    Ok(DeleteResult { id })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn setup_cat_db() -> Connection {
        let conn = Connection::open_in_memory().unwrap();
        conn.execute_batch(
            "CREATE TABLE expense_categories (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL UNIQUE,
                type TEXT NOT NULL CHECK (type IN ('fixed', 'repeatable')),
                is_active INTEGER NOT NULL DEFAULT 1,
                sort_order INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL DEFAULT (datetime('now')),
                updated_at TEXT NOT NULL DEFAULT (datetime('now'))
            );
            CREATE TABLE expenses (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                category_id INTEGER NOT NULL,
                amount_minor INTEGER NOT NULL,
                description TEXT NOT NULL DEFAULT '',
                date TEXT NOT NULL,
                created_at TEXT NOT NULL DEFAULT (datetime('now')),
                updated_at TEXT NOT NULL DEFAULT (datetime('now'))
            );
            INSERT INTO expense_categories (name, type, is_active, sort_order) VALUES ('Rent', 'fixed', 1, 1);
            INSERT INTO expense_categories (name, type, is_active, sort_order) VALUES ('Groceries', 'repeatable', 1, 2);",
        )
        .unwrap();
        conn
    }

    #[test]
    fn creates_renames_toggles_archives_and_reorders_categories() {
        let conn = setup_cat_db();

        // Create new category
        let created = create_category_impl(
            &conn,
            &CreateCategoryPayload {
                name: "Transport".into(),
                kind: "repeatable".into(),
            },
        )
        .unwrap();
        assert_eq!(created.name, "Transport");
        assert_eq!(created.kind, "repeatable");
        assert_eq!(created.sort_order, 3);

        // Duplicate name rejected (case-insensitive)
        let dup_err = create_category_impl(
            &conn,
            &CreateCategoryPayload {
                name: "transport".into(),
                kind: "fixed".into(),
            },
        );
        assert!(dup_err.is_err());

        // Rename & toggle type
        let updated = update_category_impl(
            &conn,
            created.id,
            &UpdateCategoryPayload {
                name: Some("Commute".into()),
                kind: Some("fixed".into()),
                is_active: None,
            },
        )
        .unwrap();
        assert_eq!(updated.name, "Commute");
        assert_eq!(updated.kind, "fixed");

        // Cannot archive the last remaining active repeatable category (Groceries, id=2)
        let guard_err = update_category_impl(
            &conn,
            2,
            &UpdateCategoryPayload {
                name: None,
                kind: None,
                is_active: Some(0),
            },
        );
        assert!(guard_err.is_err());

        // Archiving a fixed category succeeds
        let archived = update_category_impl(
            &conn,
            1,
            &UpdateCategoryPayload {
                name: None,
                kind: None,
                is_active: Some(0),
            },
        )
        .unwrap();
        assert_eq!(archived.is_active, 0);

        // Historical month still shows archived category if it had an expense
        conn.execute(
            "INSERT INTO expenses (category_id, amount_minor, description, date) VALUES (1, 150000, 'May rent', '2026-05-01')",
            [],
        )
        .unwrap();
        let may = list_for_month_impl(&conn, "2026-05").unwrap();
        assert!(may.iter().any(|c| c.category.id == 1));
        let june = list_for_month_impl(&conn, "2026-06").unwrap();
        assert!(!june.iter().any(|c| c.category.id == 1));

        // Reorder active categories
        let reordered = reorder_categories_impl(&conn, &[created.id, 2, 1]).unwrap();
        assert_eq!(reordered[0].id, created.id);
    }
}
