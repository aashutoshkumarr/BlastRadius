"""
weights.py — Single Source of Truth for BlastRadius Risk Weights & Guardrails.

"Weight maine soch ke rakhe, phir data dekh ke theek kiye."

Final Locked Allocation (sum = 100):
  1. Contract Break       : 30
  2. Blast Radius         : 25
  3. Missing Tests        : 15   (test-to-logic ratio, NOT raw file count!)
  4. Past Bug History     : 15   (60-day bug fixes: 0->0, 1->4, 2->8, 3->12, 4+->15)
  5. Change Size          : 10   (logic lines only: <=50->2, <=200->5, <=500->8, >500->10)
  6. Author Familiarity   :  5   (0->5, 1-2->3, 3-4->1, 5+->0)
"""

WEIGHTS = {
    "contract_break": 30,
    "blast_radius": 25,
    "missing_tests": 15,
    "bug_history": 15,
    "change_size": 10,
    "author_familiarity": 5,
}

# Factor 1: Contract Break (max 30)
CONTRACT_SCORES = {
    "breaking_api": 30,       # Field rename / removed export / API return shape break
    "breaking_migration": 24, # Database schema / migration change
    "config_change": 10,      # Behavior-changing config / retry / timeout
    "none": 0,
}

# Factor 2: Critical path keywords boosting Blast Radius
CRITICAL_PATH_KEYWORDS = (
    "auth",
    "login",
    "token",
    "payment",
    "checkout",
    "billing",
    "webhook",
    "charge",
    "security",
    "permission",
)

# Factor 4: Past Bug History (60 days, max 15)
BUG_HISTORY_BUCKETS = {
    0: 0,
    1: 4,
    2: 8,
    3: 12,
    4: 15,  # 4+ capped at 15
}

# Factor 5: Change Size (logic lines only, max 10)
CHANGE_SIZE_THRESHOLDS = [
    (50, 2),
    (200, 5),
    (500, 8),
    (10**9, 10),
]

# 3 Hard Guardrails (applied in exact order)
GUARDRAILS = {
    "docs_or_log_only_cap": 15,          # 1. Docs / comment / log only -> max 15
    "contract_break_floor": 66,          # 2. Contract broken -> min 66
    "contract_plus_no_test_floor": 75,   # 3. Contract broken + zero tests -> min 75
}

# Verdict Bands
BANDS = {
    "safe_max": 30,     # 0-30  safe
    "caution_max": 65,  # 31-65 caution
    # 66-100 high_risk
}
