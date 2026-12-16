from pydantic import BaseModel, Field

class Product(BaseModel):
    id: int
    name: str       
    description: str
    price: float
    quantity: int


class StockTransaction(BaseModel):
    product_id: int
    quantity: int = Field(gt=0)
    description: str | None = None
