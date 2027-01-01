use crate::commands::expenses::{self, BreakdownRow, CategoryWithTotals};
use crate::commands::extra_budget;
use crate::commands::income;
use crate::db::DbState;
use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};
use tauri::State;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ExtraBudgetSummary {
    pub used_minor: i64,
    pub shortfall_minor: i64,
    pub running_balance_minor: i64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MonthlyDashboard {
    pub month: String,
    pub gross_minor: i64,
    pub expenses_minor: i64,
    pub net_minor: i64,
    pub income: Vec<income::IncomeRow>,
    pub expense_categories: Vec<CategoryWithTotals>,
    pub extra_budget: ExtraBudgetSummary,
}

pub fn get_monthly_impl(conn: &Connection, month: &str) -> Result<MonthlyDashboard, String> {
    let gross_minor = income::total_for_month_impl(conn, month)?;
    let expenses_minor = expenses::total_for_month_impl(conn, month)?;
    let net_minor = gross_minor - expenses_minor;

    let history = extra_budget::compute_history_impl(conn)?;
    let month_entry = history.monthly.iter().find(|m| m.month == month);

    let extra_budget_summary = match month_entry {
        Some(m) => ExtraBudgetSummary {
            used_minor: m.withdrawals_minor,
            shortfall_minor: m.shortfall_minor,
            running_balance_minor: m.running_balance_minor,
        },
        None => ExtraBudgetSummary {
            used_minor: 0,
            shortfall_minor: 0,
            running_balance_minor: history.balance_minor,
        },
    };

    Ok(MonthlyDashboard {
        month: month.to_string(),
        gross_minor,
        expenses_minor,
        net_minor,
        income: income::list_for_month_impl(conn, month)?,
        expense_categories: expenses::list_for_month_impl(conn, month)?,
        extra_budget: extra_budget_summary,
    })
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MonthlyPerformance {
    pub month: String,
    pub gross_minor: i64,
    pub expenses_minor: i64,
    pub net_minor: i64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Analysis {
    pub avg_gross_minor: i64,
    pub avg_expenses_minor: i64,
    pub avg_net_minor: i64,
    pub highest_income_month: Option<String>,
    pub highest_expense_month: Option<String>,
    pub largest_expense_category: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TotalDashboard {
    pub gross_minor: i64,
    pub expenses_minor: i64,
    pub net_minor: i64,
    pub breakdown: Vec<BreakdownRow>,
    pub monthly_performance: Vec<MonthlyPerformance>,
    pub analysis: Analysis,
    pub extra_budget_balance_minor: i64,
}

fn build_analysis(months: &[extra_budget::MonthEntry], breakdown: &[BreakdownRow]) -> Analysis {
    if months.is_empty() {
        return Analysis {
            avg_gross_minor: 0,
            avg_expenses_minor: 0,
            avg_net_minor: 0,
            highest_income_month: None,
            highest_expense_month: None,
            largest_expense_category: None,
        };
    }

    let n = months.len() as i64;
    let sum_gross: i64 = months.iter().map(|m| m.gross_minor).sum();
    let sum_expenses: i64 = months.iter().map(|m| m.expenses_minor).sum();
    let sum_net: i64 = months.iter().map(|m| m.net_minor).sum();

    let highest_income_month = months
        .iter()
        .max_by_key(|m| m.gross_minor)
        .map(|m| m.month.clone());
    let highest_expense_month = months
        .iter()
        .max_by_key(|m| m.expenses_minor)
        .map(|m| m.month.clone());
    let largest_expense_category = breakdown
        .iter()
        .max_by_key(|b| b.total_minor)
        .map(|b| b.name.clone());

    Analysis {
        avg_gross_minor: (sum_gross as f64 / n as f64).round() as i64,
        avg_expenses_minor: (sum_expenses as f64 / n as f64).round() as i64,
        avg_net_minor: (sum_net as f64 / n as f64).round() as i64,
        highest_income_month,
        highest_expense_month,
        largest_expense_category,
    }
}

pub fn get_total_impl(conn: &Connection) -> Result<TotalDashboard, String> {
    let gross_minor = income::total_all_time_impl(conn)?;
    let expenses_minor = expenses::total_all_time_impl(conn)?;
    let net_minor = gross_minor - expenses_minor;
    let breakdown = expenses::breakdown_all_time_impl(conn)?;

    let history = extra_budget::compute_history_impl(conn)?;
    let monthly_performance = history
        .monthly
        .iter()
        .map(|m| MonthlyPerformance {
            month: m.month.clone(),
            gross_minor: m.gross_minor,
            expenses_minor: m.expenses_minor,
            net_minor: m.net_minor,
        })
        .collect();

    let analysis = build_analysis(&history.monthly, &breakdown);

    Ok(TotalDashboard {
        gross_minor,
        expenses_minor,
        net_minor,
        breakdown,
        monthly_performance,
        analysis,
        extra_budget_balance_minor: history.balance_minor,
    })
}

#[tauri::command]
pub fn dashboard_get_monthly(
    state: State<DbState>,
    month: String,
) -> Result<MonthlyDashboard, String> {
    let conn = state.0.lock().map_err(|e| e.to_string())?;
    get_monthly_impl(&conn, &month)
}

#[tauri::command]
pub fn dashboard_get_total(state: State<DbState>) -> Result<TotalDashboard, String> {
    let conn = state.0.lock().map_err(|e| e.to_string())?;
    get_total_impl(&conn)
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SearchTransactionsPayload {
    pub query: Option<String>,
    pub kind: Option<String>,
    pub start_date: Option<String>,
    pub end_date: Option<String>,
    pub limit: Option<i64>,
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct SearchTransactionRow {
    pub id: i64,
    pub kind: String,
    pub label: String,
    pub description: String,
    pub date: String,
    pub month: String,
    pub amount_minor: i64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SearchTransactionsResult {
    pub items: Vec<SearchTransactionRow>,
    pub total_income_minor: i64,
    pub total_expense_minor: i64,
    pub total_count: usize,
}

pub fn search_transactions_impl(
    conn: &Connection,
    payload: &SearchTransactionsPayload,
) -> Result<SearchTransactionsResult, String> {
    let query_trimmed = payload.query.as_deref().unwrap_or("").trim().to_lowercase();
    let like_pattern = format!("%{query_trimmed}%");
    let kind_filter = payload.kind.as_deref().unwrap_or("all");
    let start_date = payload.start_date.as_deref().unwrap_or("").trim();
    let end_date = payload.end_date.as_deref().unwrap_or("").trim();
    let limit = payload.limit.unwrap_or(100).clamp(1, 500) as usize;

    let mut all_rows: Vec<SearchTransactionRow> = Vec::new();

    if kind_filter == "all" || kind_filter == "income" {
        let mut stmt = conn
            .prepare(
                "SELECT i.id, p.name, i.description, i.date, i.amount_minor
                 FROM income i
                 JOIN people p ON p.id = i.person_id
                 WHERE (?1 = '' OR LOWER(i.description) LIKE ?2 OR LOWER(p.name) LIKE ?2)
                   AND (?3 = '' OR i.date >= ?3)
                   AND (?4 = '' OR i.date <= ?4)
                 ORDER BY i.date DESC, i.id DESC",
            )
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(
                params![&query_trimmed, &like_pattern, start_date, end_date],
                |row| {
                    let date: String = row.get(3)?;
                    let month = date.chars().take(7).collect();
                    Ok(SearchTransactionRow {
                        id: row.get(0)?,
                        kind: "income".to_string(),
                        label: row.get(1)?,
                        description: row.get(2)?,
                        date,
                        month,
                        amount_minor: row.get(4)?,
                    })
                },
            )
            .map_err(|e| e.to_string())?;

        for row in rows {
            all_rows.push(row.map_err(|e| e.to_string())?);
        }
    }

    if kind_filter == "all" || kind_filter == "expense" {
        let mut stmt = conn
            .prepare(
                "SELECT e.id, c.name, e.description, e.date, e.amount_minor
                 FROM expenses e
                 JOIN expense_categories c ON c.id = e.category_id
                 WHERE (?1 = '' OR LOWER(e.description) LIKE ?2 OR LOWER(c.name) LIKE ?2)
                   AND (?3 = '' OR e.date >= ?3)
                   AND (?4 = '' OR e.date <= ?4)
                 ORDER BY e.date DESC, e.id DESC",
            )
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(
                params![&query_trimmed, &like_pattern, start_date, end_date],
                |row| {
                    let date: String = row.get(3)?;
                    let month = date.chars().take(7).collect();
                    Ok(SearchTransactionRow {
                        id: row.get(0)?,
                        kind: "expense".to_string(),
                        label: row.get(1)?,
                        description: row.get(2)?,
                        date,
                        month,
                        amount_minor: row.get(4)?,
                    })
                },
            )
            .map_err(|e| e.to_string())?;

        for row in rows {
            all_rows.push(row.map_err(|e| e.to_string())?);
        }
    }

    all_rows.sort_by(|a, b| b.date.cmp(&a.date).then_with(|| b.id.cmp(&a.id)));

    let total_count = all_rows.len();
    let total_income_minor: i64 = all_rows
        .iter()
        .filter(|r| r.kind == "income")
        .map(|r| r.amount_minor)
        .sum();
    let total_expense_minor: i64 = all_rows
        .iter()
        .filter(|r| r.kind == "expense")
        .map(|r| r.amount_minor)
        .sum();

    all_rows.truncate(limit);

    Ok(SearchTransactionsResult {
        items: all_rows,
        total_income_minor,
        total_expense_minor,
        total_count,
    })
}

#[tauri::command]
pub fn dashboard_search_transactions(
    state: State<DbState>,
    payload: SearchTransactionsPayload,
) -> Result<SearchTransactionsResult, String> {
    let conn = state.0.lock().map_err(|e| e.to_string())?;
    search_transactions_impl(&conn, &payload)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn setup_mem_db() -> Connection {
        let conn = Connection::open_in_memory().unwrap();
        conn.execute_batch(
            "CREATE TABLE people (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, sort_order INTEGER NOT NULL DEFAULT 0);
             CREATE TABLE income (id INTEGER PRIMARY KEY AUTOINCREMENT, person_id INTEGER NOT NULL, amount_minor INTEGER NOT NULL, description TEXT NOT NULL DEFAULT '', date TEXT NOT NULL);
             CREATE TABLE expense_categories (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, type TEXT NOT NULL, is_active INTEGER NOT NULL DEFAULT 1, sort_order INTEGER NOT NULL DEFAULT 0);
             CREATE TABLE expenses (id INTEGER PRIMARY KEY AUTOINCREMENT, category_id INTEGER NOT NULL, amount_minor INTEGER NOT NULL, description TEXT NOT NULL DEFAULT '', date TEXT NOT NULL);
             INSERT INTO people (name, sort_order) VALUES ('Alice', 1);
             INSERT INTO expense_categories (name, type, sort_order) VALUES ('Groceries', 'repeatable', 1);
             INSERT INTO income (person_id, amount_minor, description, date) VALUES (1, 500000, 'Monthly Salary', '2026-05-01');
             INSERT INTO expenses (category_id, amount_minor, description, date) VALUES (1, 125000, 'Supermarket run', '2026-05-10');
             INSERT INTO expenses (category_id, amount_minor, description, date) VALUES (1, 45000, 'Coffee beans', '2026-06-02');",
        )
        .unwrap();
        conn
    }

    #[test]
    fn searches_by_query_kind_and_date() {
        let conn = setup_mem_db();
        let res = search_transactions_impl(
            &conn,
            &SearchTransactionsPayload {
                query: Some("supermarket".into()),
                kind: Some("all".into()),
                start_date: None,
                end_date: None,
                limit: None,
            },
        )
        .unwrap();
        assert_eq!(res.total_count, 1);
        assert_eq!(res.total_expense_minor, 125000);
        assert_eq!(res.total_income_minor, 0);

        let may_only = search_transactions_impl(
            &conn,
            &SearchTransactionsPayload {
                query: None,
                kind: Some("all".into()),
                start_date: Some("2026-05-01".into()),
                end_date: Some("2026-05-31".into()),
                limit: None,
            },
        )
        .unwrap();
        assert_eq!(may_only.total_count, 2);
        assert_eq!(may_only.total_income_minor, 500000);
        assert_eq!(may_only.total_expense_minor, 125000);
    }
}
