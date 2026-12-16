import pytest

import main


def add_product(db, *, product_id=1, quantity=1, name="Apple Watch"):
    product = main.database_models.Product(
        id=product_id,
        name=name,
        description="Inventory test product",
        price=299.99,
        quantity=quantity,
    )
    db.add(product)
    db.commit()
    return product


def test_stock_in_adds_quantity_records_movement_and_keeps_product(client, db_session):
    add_product(db_session, product_id=3, quantity=1)

    response = client.post(
        "/stock/in",
        json={"product_id": 3, "quantity": 5, "description": "New delivery"},
    )
    assert response.status_code == 200
    result = response.json()

    assert result["current_stock"] == 6
    assert result["movement_type"] == "STOCK_IN"
    assert result["quantity"] == 5

    product_response = client.get("/products/3")
    assert product_response.status_code == 200
    assert product_response.json()["name"] == "Apple Watch"
    assert product_response.json()["quantity"] == 6

    movements_response = client.get("/stock/movements")
    assert movements_response.status_code == 200
    movements = movements_response.json()
    assert len(movements) == 1
    assert movements[0]["product_name"] == "Apple Watch"
    assert movements[0]["description"] == "New delivery"


def test_stock_out_decreases_quantity_and_rejects_excess_without_history(client, db_session):
    add_product(db_session, product_id=4, quantity=3)

    response = client.post("/stock/out", json={"product_id": 4, "quantity": 2})
    assert response.status_code == 200
    result = response.json()

    assert result["current_stock"] == 1
    assert db_session.get(main.database_models.Product, 4).quantity == 1

    error = client.post("/stock/out", json={"product_id": 4, "quantity": 2})

    assert error.status_code == 400
    assert "Insufficient stock" in error.json()["detail"]
    assert db_session.get(main.database_models.Product, 4).quantity == 1
    assert db_session.query(main.database_models.StockMovement).count() == 1


@pytest.mark.parametrize("quantity", [0, -1])
def test_stock_transaction_rejects_zero_or_negative_quantity(client, quantity):
    response = client.post("/stock/in", json={"product_id": 1, "quantity": quantity})
    assert response.status_code == 422


def test_product_crud_still_works(client):
    product = {
        "id": 8,
        "name": "Keyboard",
        "description": "Mechanical keyboard",
        "price": 89.5,
        "quantity": 4,
    }
    assert client.post("/products", json=product).status_code == 200

    updated = {**product, "name": "Keyboard Pro", "quantity": 7}
    assert client.put("/products/8", json=updated).json() == "product updated successfully"
    fetched = client.get("/products/8").json()
    assert fetched["name"] == "Keyboard Pro"
    assert fetched["quantity"] == 7

    assert client.delete("/products/8").json()["message"] == "Product deleted successfully"
    assert client.get("/products/8").json() == {"error": "Product not found"}
