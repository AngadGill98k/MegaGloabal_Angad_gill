const express = require("express");
const jwt = require("jsonwebtoken");
const Product = require("./models/Product.js");
const User = require("./models/User.js");
const app = express();
const PORT=5000
const cors = require("cors");
app.use(
  cors({
    origin: "*", // React default port
    credentials: true,
  })
);


app.use(express.json());

const SECRET_KEY = "asdadasdasdasda";


const authMiddleware = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    return res.status(401).json({
      message: "No token provided",
    });
  }

  // Bearer token
  const token = authHeader.split(" ")[1];

  try {
    const decoded = jwt.verify(token, SECRET_KEY);

    // Store user data in request
    req.user = decoded;

    next();
  } catch (error) {
    return res.status(401).json({
      message: "Invalid token",
    });
  }
};
app.use(authMiddleware)


app.get("/", (req, res) => {
  res.send("Server is running!");
});

app.post("/sign-up", async (req, res) => {
  try {
    const { name, email, password } = req.body;

    // check user exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: "User already exists" });
    }

    // hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await User.create({
      name,
      email,
      password: hashedPassword,
    });

    res.status(201).json({
      message: "User registered successfully",
      userId: user._id,
    });

  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

app.post("/signin", async (req, res) => {
  try {
    const { email, password } = req.body;

    // find user
    const user = await User.findOne({ email });

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    // compare password
    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    // create token
    const token = jwt.sign(
      { userId: user._id },
      SECRET_KEY,
      { expiresIn: "1d" }
    );

    res.json({
      message: "Login successful",
      token,
    });

  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

app.post("/add-products", authMiddleware, async (req, res) => {
  try {
    const { productName, price, stock, category } = req.body;

    const userId = req.user.userId;

    // Create unique productId
    const productId = "orsomeuuidormonngosee_id" + Date.now();

    const product = await Product.create({
      productId,
      productName,
      price,
      stock,
      category,
      userId,
    });

    res.status(201).json({
      message: "Product added successfully",
      product,
    });

  } catch (error) {
    res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
});
app.delete("/delete-products", authMiddleware, async (req, res) => {
  try {
    const { productId } = req.body;

    const userId = req.user.userId;

    const deletedProduct = await Product.deleteOne({
      productId: productId,
      userId: userId,
    });

    if (deletedProduct.deletedCount === 0) {
      return res.status(404).json({
        message: "Product not found",
      });
    }

    res.status(200).json({
      message: "Product deleted successfully",
    });

  } catch (error) {
    res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
});
app.post("/edit-products", authMiddleware, async (req, res) => {
  try {
    let { productId, stock, category, price } = req.body;

    const userId = req.user.userId;

    const updatedProduct = await Product.findOneAndUpdate(
      {
        productId: productId,
        userId: userId,
      },
      {
        stock,
        category,
        price,
      },
      {
        new: true, // returns updated document
      }
    );

    if (!updatedProduct) {
      return res.status(404).json({
        message: "Product not found",
      });
    }

    res.status(200).json({
      message: "Product updated successfully",
      product: updatedProduct,
    });

  } catch (error) {
    res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
});

const Order = require("./models/Order");

app.post("/place-order", authMiddleware, async (req, res) => {
  try {
    const { products } = req.body;
    const userId = req.user.userId;

    let totalAmount = 0;
    const orderProducts = [];

    // 1. Check stock first (important)
    for (let item of products) {
      const product = await Product.findOne({
        productId: item.productId,
      });

      if (!product) {
        return res.status(404).json({
          message: `Product not found: ${item.productId}`,
        });
      }

      const quantity = item.quantity || 1;

      // ❌ Not enough stock check
      if (product.stock < quantity) {
        return res.status(400).json({
          message: `Not enough stock for ${product.productName}`,
        });
      }
    }

    // 2. Deduct stock + calculate total
    for (let item of products) {
      const product = await Product.findOne({
        productId: item.productId,
      });

      const quantity = item.quantity || 1;

      // reduce stock
      product.stock -= quantity;
      await product.save();

      totalAmount += product.price * quantity;

      orderProducts.push({
        productId: product.productId,
        productName: product.productName,
        quantity,
      });
    }

    // 3. Create order
    const order = await Order.create({
      userId,
      products: orderProducts,
      totalAmount,
    });

    res.status(201).json({
      message: "Order placed successfully",
      order,
    });

  } catch (error) {
    res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
});

app.get("/search-products", authMiddleware, async (req, res) => {
  try {
    const { name } = req.query;

    if (!name) {
      return res.status(400).json({
        message: "Please provide product name to search",
      });
    }

    const products = await Product.find({
      productName: {
        $regex: name,
        $options: "i", // case-insensitive
      },
    });

    res.status(200).json({
      message: "Products found",
      count: products.length,
      products,
    });

  } catch (error) {
    res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
});


app.get("/get-products", authMiddleware, async (req, res) => {
  try {
    const products = await Product.find();

    res.json({
      message: "Products fetched",
      products,
    });

  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
});

const Cart = require("./models/Cart");

app.get("/cart", authMiddleware, async (req, res) => {
  try {
    const userId = req.user.userId;

    const cartItems = await Cart.find({ userId });

    res.status(200).json({
      message: "Cart fetched successfully",
      count: cartItems.length,
      cart: cartItems,
    });

  } catch (error) {
    res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
});

app.listen(PORT, () => {
  console.log(`Server started on port ${PORT}`);
});