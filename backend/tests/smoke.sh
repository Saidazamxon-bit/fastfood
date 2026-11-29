#!/usr/bin/env bash
# API smoke test.  Usage: backend/tests/smoke.sh http://localhost:8000/api
set -u
B=${1:-http://127.0.0.1:8000/api}; J='Content-Type: application/json'; FAIL=0
check() { if echo "$2" | grep -q "$3"; then echo "✔ $1"; else echo "✘ $1 → $2"; FAIL=1; fi; }
check "health"            "$(curl -s $B/health)" '"ok":true'
check "config"            "$(curl -s $B/config)" '"payments"'
check "products"          "$(curl -s "$B/products?category=burger")" '"slug"'
check "quote ignores client price" "$(curl -s -XPOST $B/cart/quote -H "$J" -d '{"items":[{"product_id":6,"quantity":1,"price":1}],"order_type":"pickup"}')" '"subtotal":36000'
check "qty validation"    "$(curl -s -XPOST $B/cart/quote -H "$J" -d '{"items":[{"product_id":2,"quantity":0}]}')" 'error'
check "fake payment refused" "$(curl -s -XPOST $B/orders -H "$J" -d '{"customer_name":"Test","customer_phone":"901110000","order_type":"pickup","payment_method":"payme","items":[{"product_id":2,"quantity":1}]}')" 'payment_unavailable\|closed'
check "admin protected"   "$(curl -s $B/admin/dashboard)" 'Admin sifatida kiring'
check "payme auth"        "$(curl -s -XPOST $B/payments/payme -H "$J" -d '{"id":1,"method":"CheckTransaction","params":{}}')" '\-32504'
exit $FAIL
