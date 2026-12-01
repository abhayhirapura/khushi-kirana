import Cart from '../models/Cart.js';
import Product from '../models/Product.js';

function formatCartForCustomer(cart) {
  const items = (cart?.items || [])
    .filter((it) => it.product)
    .map((it) => {
      const dto = Product.toCustomerDTO(it.product);
      const variant = dto.variants?.find((v) => v._id?.toString() === String(it.variantId)) || dto.variants?.[0];
      return {
        _id: it._id,
        product: dto,
        variantId: variant?._id || it.variantId,
        variantLabel: variant?.label || it.variantLabel || 'Standard',
        unitPricePaise: variant ? variant.sellingPricePaise : dto.sellingPricePaise,
        mrpPaise: variant ? variant.mrpPaise : dto.mrpPaise,
        baseUnitQtyPerItem: variant?.baseUnitQty || it.baseUnitQtyPerItem || 1,
        quantity: it.quantity
      };
    });
  return { _id: cart?._id, items, couponCode: cart?.couponCode || '' };
}

export const getCart = async (req, res) => {
  try {
    let cart = await Cart.findOne({ user: req.user._id }).populate('items.product');
    if (!cart) {
      cart = await Cart.create({ user: req.user._id, items: [] });
    }
    res.json(formatCartForCustomer(cart));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const addToCart = async (req, res) => {
  const { productId, variantId, quantity } = req.body;
  const qty = Math.max(1, Math.round(Number(quantity) || 1));

  try {
    const product = await Product.findOne({ _id: productId, isPublished: true, isArchived: { $ne: true } });
    if (!product) return res.status(404).json({ message: 'Product not found' });

    const variant = (variantId && product.variants?.id(variantId)) || product.variants?.[0];
    const resolvedVariantId = variant?._id?.toString() || 'default';
    const baseUnitQtyPerItem = variant?.baseUnitQty || (product.baseUnit === 'unit' ? 1 : 1000);

    let cart = await Cart.findOne({ user: req.user._id });
    if (!cart) cart = new Cart({ user: req.user._id, items: [] });

    const idx = cart.items.findIndex(
      (it) => it.product.toString() === productId && (it.variantId || 'default') === resolvedVariantId
    );
    if (idx > -1) {
      cart.items[idx].quantity += qty;
    } else {
      cart.items.push({
        product: productId,
        variantId: resolvedVariantId,
        variantLabel: variant?.label || 'Standard',
        baseUnitQtyPerItem,
        quantity: qty
      });
    }

    await cart.save();
    const populated = await Cart.findOne({ user: req.user._id }).populate('items.product');
    res.json(formatCartForCustomer(populated));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const updateCartItem = async (req, res) => {
  const qty = Math.round(Number(req.body.quantity));
  const variantId = req.query.variantId || req.body.variantId;
  if (qty < 1) return res.status(400).json({ message: 'Quantity must be at least 1' });

  try {
    const cart = await Cart.findOne({ user: req.user._id });
    if (!cart) return res.status(404).json({ message: 'Cart not found' });

    const idx = cart.items.findIndex(
      (it) =>
        it.product.toString() === req.params.productId &&
        (!variantId || (it.variantId || 'default') === String(variantId))
    );
    if (idx === -1) return res.status(404).json({ message: 'Item not found in cart' });

    cart.items[idx].quantity = qty;
    await cart.save();
    const populated = await Cart.findOne({ user: req.user._id }).populate('items.product');
    res.json(formatCartForCustomer(populated));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const removeFromCart = async (req, res) => {
  const variantId = req.query.variantId;
  try {
    const cart = await Cart.findOne({ user: req.user._id });
    if (!cart) return res.status(404).json({ message: 'Cart not found' });

    cart.items = cart.items.filter(
      (it) =>
        !(it.product.toString() === req.params.productId &&
          (!variantId || (it.variantId || 'default') === String(variantId)))
    );
    await cart.save();
    const populated = await Cart.findOne({ user: req.user._id }).populate('items.product');
    res.json(formatCartForCustomer(populated));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const clearCart = async (req, res) => {
  await Cart.findOneAndUpdate({ user: req.user._id }, { items: [], couponCode: '' });
  res.json({ message: 'Cart cleared successfully', items: [] });
};
