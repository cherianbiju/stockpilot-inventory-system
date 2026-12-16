import os

from fastapi import FastAPI, Depends, HTTPException
from models import Product, StockTransaction
from database import session, engine
import database_models
from sqlalchemy.orm import Session
from fastapi.middleware.cors import CORSMiddleware


database_models.Base.metadata.create_all(bind=engine)

app = FastAPI()
allowed_origins = {"http://localhost:3000"}
allowed_origins.update(
    origin.strip().rstrip("/")
    for origin in os.getenv("CORS_ORIGINS", "").split(",")
    if origin.strip()
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=sorted(allowed_origins),
    allow_methods=["*"],
    allow_headers=["*"])


def get_db():
    db = session()
    try:
        yield db
    finally:
        db.close()


def record_stock_movement(payload: StockTransaction, movement_type: str, db: Session):
    product = db.query(database_models.Product).filter(
        database_models.Product.id == payload.product_id
    ).with_for_update().first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    if movement_type == "STOCK_OUT" and payload.quantity > product.quantity:
        raise HTTPException(
            status_code=400,
            detail=f"Insufficient stock. Available: {product.quantity}, requested: {payload.quantity}.",
        )
    try:
        current_quantity = product.quantity or 0
        updated_quantity = (
            current_quantity + payload.quantity
            if movement_type == "STOCK_IN"
            else current_quantity - payload.quantity
        )
        product.quantity = updated_quantity
        movement = database_models.StockMovement(
            product_id=product.id,
            movement_type=movement_type,
            quantity=payload.quantity,
            description=payload.description,
        )
        db.add(movement)
        db.commit()
        db.refresh(movement)
        db.refresh(product)
        return {
            "id": movement.id,
            "product_id": movement.product_id,
            "movement_type": movement.movement_type,
            "quantity": movement.quantity,
            "timestamp": movement.timestamp,
            "description": movement.description,
            "current_stock": product.quantity,
        }
    except Exception:
        db.rollback()
        raise


@app.post("/stock/in")
def stock_in(payload: StockTransaction, db: Session = Depends(get_db)):
    return record_stock_movement(payload, "STOCK_IN", db)


@app.post("/stock/out")
def stock_out(payload: StockTransaction, db: Session = Depends(get_db)):
    return record_stock_movement(payload, "STOCK_OUT", db)


@app.get("/stock/movements")
def get_stock_movements(db: Session = Depends(get_db)):
    rows = db.query(
        database_models.StockMovement,
        database_models.Product.name.label("product_name"),
    ).outerjoin(
        database_models.Product,
        database_models.Product.id == database_models.StockMovement.product_id,
    ).order_by(database_models.StockMovement.timestamp.desc(), database_models.StockMovement.id.desc()).all()
    return [
        {
            "id": movement.id,
            "product_id": movement.product_id,
            "product_name": product_name or f"Deleted product #{movement.product_id}",
            "movement_type": movement.movement_type,
            "quantity": movement.quantity,
            "timestamp": movement.timestamp,
            "description": movement.description,
        }
        for movement, product_name in rows
    ]

@app.get("/")
def greet():
    return "Hello, welcome .... "

@app.get("/products")
def get_products(db: Session = Depends(get_db)):
    db_products = db.query(database_models.Product).all()
    return db_products

@app.get("/products/{id}")
def get_product(id: int, db: Session = Depends(get_db)):
    db_product = db.query(database_models.Product).filter(database_models.Product.id == id).first()
    if db_product:
        return db_product
    return {"error": "Product not found"}

@app.post("/products")
def create_product(product: Product, db: Session = Depends(get_db)):
    if product.quantity < 0:
        raise HTTPException(status_code=400, detail="Product stock cannot be negative")
    db.add(database_models.Product(**product.model_dump()))
    db.commit()
    return product

@app.put("/products/{id}")
def update_product(id: int, product: Product, db: Session = Depends(get_db)):
    if product.quantity < 0:
        raise HTTPException(status_code=400, detail="Product stock cannot be negative")
    db_product = db.query(database_models.Product).filter(database_models.Product.id == id).first()
    if db_product:
        db_product.name = product.name
        db_product.description = product.description
        db_product.price = product.price
        db_product.quantity = product.quantity
        db.commit()
        return "product updated successfully"

    else:
        return {"error": "Product not found"}


@app.delete("/products/{id}")
def delete_product(id: int, db: Session = Depends(get_db)):
    db_product = db.query(database_models.Product).filter(database_models.Product.id == id).first()
    if db_product:
        db.delete(db_product)
        db.commit()
        return {"message": "Product deleted successfully"}
    return {"error": "Product not found"}

