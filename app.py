from flask import Flask, render_template, request, jsonify

app = Flask(__name__)

balances = {}

def add_expense(payer, amount, people):
    all_people = [payer] + people
    split_amount = amount / len(all_people)

    for person in all_people:
        balances[person] = balances.get(person, 0) - split_amount

    balances[payer] += amount


@app.route("/")
def home():
    return render_template("index.html")


@app.route("/calculate", methods=["POST"])
def calculate():
    data = request.get_json()

    payer = data.get("payer", "").strip()
    amount = data.get("amount")
    people = data.get("people", [])

    if not payer or not amount:
        return jsonify({"error": "Payer and amount are required"}), 400

    try:
        amount = float(amount)
    except ValueError:
        return jsonify({"error": "Amount must be a number"}), 400

    if amount <= 0:
        return jsonify({"error": "Amount must be greater than 0"}), 400

    people = [p.strip() for p in people if p.strip()]
    all_people = [payer] + people

    if len(set(all_people)) != len(all_people):
        return jsonify({"error": "Duplicate names are not allowed"}), 400

    split_amount = amount / len(all_people)
    result = {}

    for person in all_people:
        result[person] = result.get(person, 0) - split_amount

    result[payer] += amount

    return jsonify(result)


@app.route("/person-details/<person_name>")
def person_details(person_name):
    debtors = []
    creditors = []

    for person, balance in balances.items():
        rounded_balance = round(balance, 2)
        if rounded_balance < 0:
            debtors.append([person, -rounded_balance])
        elif rounded_balance > 0:
            creditors.append([person, rounded_balance])

    settlements = []
    i = 0
    j = 0

    while i < len(debtors) and j < len(creditors):
        debtor_name, debtor_amount = debtors[i]
        creditor_name, creditor_amount = creditors[j]

        amount = min(debtor_amount, creditor_amount)
        amount = round(amount, 2)

        settlements.append({
            "from": debtor_name,
            "to": creditor_name,
            "amount": amount
        })

        debtors[i][1] = round(debtors[i][1] - amount, 2)
        creditors[j][1] = round(creditors[j][1] - amount, 2)

        if debtors[i][1] == 0:
            i += 1
        if creditors[j][1] == 0:
            j += 1

    receives_from = []
    pays_to = []

    for item in settlements:
        if item["to"] == person_name:
            receives_from.append({
                "person": item["from"],
                "amount": item["amount"]
            })
        if item["from"] == person_name:
            pays_to.append({
                "person": item["to"],
                "amount": item["amount"]
            })

    balance = round(balances.get(person_name, 0), 2)

    return jsonify({
        "person": person_name,
        "net_balance": balance,
        "total_to_receive": round(sum(x["amount"] for x in receives_from), 2),
        "total_to_pay": round(sum(x["amount"] for x in pays_to), 2),
        "receives_from": receives_from,
        "pays_to": pays_to
    })

@app.route("/clear", methods=["POST"])
def clear_all():
    balances.clear()
    return jsonify({
        "message": "All balances cleared successfully",
        "balances": {}
    })


@app.route("/remember", methods=["POST"])
def remember():
    data = request.get_json()

    payer = data.get("payer", "").strip()
    amount = data.get("amount")
    people = data.get("people", [])

    if not payer or not amount:
        return jsonify({"error": "Payer and amount are required"}), 400

    try:
        amount = float(amount)
    except ValueError:
        return jsonify({"error": "Amount must be a number"}), 400

    if amount <= 0:
        return jsonify({"error": "Amount must be greater than 0"}), 400

    people = [p.strip() for p in people if p.strip()]
    all_people = [payer] + people

    if len(all_people) == 0:
        return jsonify({"error": "No people provided"}), 400

    if len(set(all_people)) != len(all_people):
        return jsonify({"error": "Duplicate names are not allowed"}), 400

    add_expense(payer, amount, people)

    return jsonify({
        "message": "Saved successfully",
        "balances": balances
    })


@app.route("/balances")
def get_balances():
    return jsonify(balances)


@app.route("/users")
def users():
    return jsonify(sorted(balances.keys()))


@app.route("/settle", methods=["POST"])
def settle():
    data = request.get_json()

    from_person = data.get("from", "").strip()
    to_person = data.get("to", "").strip()
    amount = data.get("amount")

    if not from_person or not to_person or not amount:
        return jsonify({"error": "All settlement fields are required"}), 400

    if from_person == to_person:
        return jsonify({"error": "Sender and receiver cannot be the same"}), 400

    try:
        amount = float(amount)
    except ValueError:
        return jsonify({"error": "Amount must be a number"}), 400

    if amount <= 0:
        return jsonify({"error": "Amount must be greater than 0"}), 400

    if from_person not in balances or to_person not in balances:
        return jsonify({"error": "Both users must exist"}), 400

    balances[from_person] += amount
    balances[to_person] -= amount

    return jsonify({
        "message": "Settlement complete",
        "balances": balances
    })


if __name__ == "__main__":
    app.run(debug=True)