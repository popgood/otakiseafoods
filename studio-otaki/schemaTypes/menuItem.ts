export default {
  name: 'menuItem',
  title: 'Menu Item',
  type: 'document',
  fields: [
    {
      name: 'name',
      title: 'Item Name',
      type: 'string',
      validation: (Rule: any) => Rule.required(),
    },
    {
      name: 'price',
      title: 'Price ($)',
      type: 'number',
      validation: (Rule: any) => Rule.required().min(0),
    },
    {
      name: 'category',
      title: 'Category',
      type: 'string',
      options: {
        list: [
          {title: 'Deep Fried', value: 'deepfried'},
          {title: 'Shell Fish', value: 'shellfish'},
          {title: 'Chips', value: 'chips'},
          {title: 'Desserts', value: 'desserts'},
          {title: 'Fresh Fillets', value: 'freshfish'},
          {title: 'Dinners', value: 'dinners'},
          {title: 'Gourmet Burgers', value: 'burgers'},
          {title: 'Family Packs', value: 'packs'},
        ],
        layout: 'radio',
      },
      validation: (Rule: any) => Rule.required(),
    },
    {
      name: 'description',
      title: 'Description',
      type: 'text',
      rows: 2,
    },
    {
      name: 'isAvailable',
      title: 'Available / In Stock',
      type: 'boolean',
      initialValue: true,
    },
  ],
  preview: {
    select: {
      title: 'name',
      price: 'price',
      category: 'category',
      available: 'isAvailable',
    },
    prepare({title, price, category, available}: any) {
      const priceStr = typeof price === 'number' ? `$${price.toFixed(2)}` : ''
      const status = available === false ? ' [Unavailable]' : ''
      return {
        title: `${title}${status}`,
        subtitle: [category, priceStr].filter(Boolean).join(' • '),
      }
    },
  },
}
