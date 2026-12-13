import { Request, Response } from "express";
import { ProductService } from "../services/product.service";
import { AuthRequest } from "../middleware/requireAuth";

export class ProductController {
  static async create(req: AuthRequest, res: Response) {
    try {
      const product = await ProductService.createProduct(req.body, req.user!.userId);
      res.status(201).json(product);
    } catch (error: any) {
      if (error.message === "SKU_EXISTS") {
        res.status(409).json({ error: "Product SKU already exists", code: "CONFLICT" });
      } else {
        res.status(500).json({ error: "Internal Server Error", code: "INTERNAL_ERROR" });
      }
    }
  }

  static async list(req: Request, res: Response) {
    try {
      const products = await ProductService.getProducts();
      res.json(products);
    } catch (error: any) {
      res.status(500).json({ error: "Internal Server Error", code: "INTERNAL_ERROR" });
    }
  }

  static async getBom(req: Request, res: Response) {
    try {
      const items = await ProductService.getProductBom(req.params.id);
      res.json(items);
    } catch (error: any) {
      if (error.message === "PRODUCT_NOT_FOUND") {
        res.status(404).json({ error: "Product not found", code: "NOT_FOUND" });
      } else {
        res.status(500).json({ error: "Internal Server Error", code: "INTERNAL_ERROR" });
      }
    }
  }

  static async updateBom(req: AuthRequest, res: Response) {
    try {
      const items = await ProductService.updateProductBom(req.params.id, req.body.items, req.user!.userId);
      res.json(items);
    } catch (error: any) {
      if (error.message === "PRODUCT_NOT_FOUND") {
        res.status(404).json({ error: "Product not found", code: "NOT_FOUND" });
      } else if (error.message === "EMPTY_BOM") {
        res.status(400).json({ error: "Master BOM requires at least one material", code: "BAD_REQUEST" });
      } else if (error.message === "DUPLICATE_MATERIAL") {
        res.status(400).json({ error: "Duplicate materials in Master BOM", code: "BAD_REQUEST" });
      } else if (error.message === "INACTIVE_OR_INVALID_MATERIAL") {
        res.status(400).json({ error: "One or more materials are inactive or do not exist", code: "BAD_REQUEST" });
      } else {
        res.status(500).json({ error: "Internal Server Error", code: "INTERNAL_ERROR" });
      }
    }
  }
}
