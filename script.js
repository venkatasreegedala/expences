function generateInputs() {
    const count = parseInt(document.getElementById("count").value);
    const container = document.getElementById("names");
    container.innerHTML = "";

    if (isNaN(count) || count < 0) {
        alert("Enter a valid number of people.");
        return;
    }

    for (let i = 0; i < count; i++) {
        const input = document.createElement("input");
        input.type = "text";
        input.placeholder = "Person " + (i + 1);
        input.className = "person";
        container.appendChild(input);
    }
}

function getPeople() {
    const inputs = document.getElementsByClassName("person");
    const people = [];

    for (let input of inputs) {
        const name = input.value.trim();
        if (name !== "") {
            people.push(name);
        }
    }

    return people;
}

function showResult(data) {
    const result = document.getElementById("result");
    result.innerHTML = "";

    if (data.error) {
        alert(data.error);
        return;
    }

    const people = Object.keys(data).sort();

    if (people.length === 0) {
        result.innerHTML = "<li>No balances yet.</li>";
        return;
    }

    for (let person of people) {
        const li = document.createElement("li");
        const balance = data[person];

        if (balance < 0) {
            li.innerText = `${person} should pay ₹${Math.abs(balance).toFixed(2)}`;
            li.className = "owes";
        } else if (balance > 0) {
            li.innerText = `${person} should receive ₹${balance.toFixed(2)}`;
            li.className = "gets";
        } else {
            li.innerText = `${person} is settled up`;
            li.className = "neutral";
        }

        result.appendChild(li);
    }
}

function calculateExpense() {
    const payer = document.getElementById("payer").value.trim();
    const amount = document.getElementById("amount").value.trim();
    const people = getPeople();

    fetch("/calculate", {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({ payer, amount, people })
    })
    .then(res => res.json())
    .then(data => showResult(data))
    .catch(err => alert("Error: " + err));
}

function rememberExpense() {
    const payer = document.getElementById("payer").value.trim();
    const amount = document.getElementById("amount").value.trim();
    const people = getPeople();

    fetch("/remember", {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({ payer, amount, people })
    })
    .then(res => res.json())
    .then(data => {
        if (data.error) {
            alert(data.error);
            return;
        }
        alert(data.message);
        showResult(data.balances);
        loadUsers();
    })
    .catch(err => alert("Error: " + err));
}

function settleExpense() {
    const from = document.getElementById("from").value;
    const to = document.getElementById("to").value;
    const amount = document.getElementById("settleAmount").value.trim();

    fetch("/settle", {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({ from, to, amount })
    })
    .then(res => res.json())
    .then(data => {
        if (data.error) {
            alert(data.error);
            return;
        }
        alert(data.message);
        showResult(data.balances);
        loadUsers();
    })
    .catch(err => alert("Error: " + err));
}

function loadUsers() {
    fetch("/users")
    .then(res => res.json())
    .then(users => {
        const from = document.getElementById("from");
        const to = document.getElementById("to");

        from.innerHTML = "";
        to.innerHTML = "";

        users.forEach(user => {
            from.innerHTML += `<option value="${user}">${user}</option>`;
            to.innerHTML += `<option value="${user}">${user}</option>`;
        });

        updateSettlePreview();
        loadPersonDropdown();
    });
}



function loadBalances() {
    fetch("/balances")
    .then(res => res.json())
    .then(data => showResult(data))
    .catch(err => alert("Error: " + err));
}

window.onload = function () {
    loadUsers();
    loadBalances();
};

function updateSettlePreview() {
    const from = document.getElementById("from").value;
    const to = document.getElementById("to").value;
    const amount = document.getElementById("settleAmount").value;
    const preview = document.getElementById("settlePreview");

    if (!from || !to || !amount) {
        preview.innerText = "Select users and enter amount.";
        return;
    }

    if (from === to) {
        preview.innerText = "Payer and receiver cannot be the same person.";
        return;
    }

    preview.innerText = `${from} pays ${to} ₹${parseFloat(amount).toFixed(2)} to settle.`;
}

function loadPersonDropdown() {
    fetch("/users")
    .then(res => res.json())
    .then(users => {
        const personSelect = document.getElementById("personSelect");
        personSelect.innerHTML = '<option value="">-- Select Person --</option>';

        users.forEach(user => {
            personSelect.innerHTML += `<option value="${user}">${user}</option>`;
        });
    });
}

function loadPersonDetails() {
    const person = document.getElementById("personSelect").value;
    const summary = document.getElementById("personSummary");
    const receiveList = document.getElementById("receiveList");
    const payList = document.getElementById("payList");

    receiveList.innerHTML = "";
    payList.innerHTML = "";

    if (!person) {
        summary.innerHTML = "<p>Select a person to see details.</p>";
        return;
    }

    fetch(`/person-details/${encodeURIComponent(person)}`)
    .then(res => res.json())
    .then(data => {
        let statusText = "";

        if (data.net_balance > 0) {
            statusText = `${data.person} should receive ₹${data.net_balance.toFixed(2)} overall.`;
        } else if (data.net_balance < 0) {
            statusText = `${data.person} should pay ₹${Math.abs(data.net_balance).toFixed(2)} overall.`;
        } else {
            statusText = `${data.person} is settled up.`;
        }

        summary.innerHTML = `
            <p><strong>${data.person}</strong></p>
            <p>${statusText}</p>
            <p>Total to receive: ₹${data.total_to_receive.toFixed(2)}</p>
            <p>Total to pay: ₹${data.total_to_pay.toFixed(2)}</p>
        `;

        if (data.receives_from.length === 0) {
            receiveList.innerHTML = "<li>No one needs to pay this person.</li>";
        } else {
            data.receives_from.forEach(item => {
                receiveList.innerHTML += `<li>${item.person} pays ${data.person} ₹${item.amount.toFixed(2)}</li>`;
            });
        }

        if (data.pays_to.length === 0) {
            payList.innerHTML = "<li>This person does not need to pay anyone.</li>";
        } else {
            data.pays_to.forEach(item => {
                payList.innerHTML += `<li>${data.person} pays ${item.person} ₹${item.amount.toFixed(2)}</li>`;
            });
        }
    });
}

function clearAll() {
    const confirmClear = confirm("Are you sure you want to clear all balances?");

    if (!confirmClear) {
        return;
    }

    fetch("/clear", {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        }
    })
    .then(res => res.json())
    .then(data => {
        alert(data.message);

        document.getElementById("result").innerHTML = "";
        document.getElementById("from").innerHTML = "";
        document.getElementById("to").innerHTML = "";
        document.getElementById("personSelect").innerHTML = '<option value="">-- Select Person --</option>';
        document.getElementById("receiveList").innerHTML = "";
        document.getElementById("payList").innerHTML = "";
        document.getElementById("personSummary").innerHTML = "<p>Select a person to see details.</p>";

        loadBalances();
        loadUsers();
    })
    .catch(err => {
        alert("Error clearing balances");
        console.error(err);
    });
}