import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

// 分类种子数据
const categories = [
  { id: "cat_digital", name: "数码", slug: "digital" },
  { id: "cat_clothing", name: "服饰", slug: "clothing" },
  { id: "cat_home", name: "家居", slug: "home" },
  { id: "cat_food", name: "食品", slug: "food" },
];

// 商品种子数据（价格单位为分）
const products = [
  {
    id: "prod_headphone",
    name: "无线蓝牙耳机",
    description: "轻量入耳式设计，24 小时续航，支持主动降噪。",
    price: 29900,
    stock: 120,
    categoryId: "cat_digital",
  },
  {
    id: "prod_powerbank",
    name: "便携充电宝",
    description: "10000mAh 容量，双向快充，小巧便携。",
    price: 12900,
    stock: 200,
    categoryId: "cat_digital",
  },
  {
    id: "prod_smartband",
    name: "智能手环",
    description: "心率与睡眠监测，5ATM 防水，续航 14 天。",
    price: 24900,
    stock: 90,
    categoryId: "cat_digital",
  },
  {
    id: "prod_tshirt",
    name: "纯棉基础 T 恤",
    description: "100% 精梳棉，宽松版型，四季百搭。",
    price: 9900,
    stock: 300,
    categoryId: "cat_clothing",
  },
  {
    id: "prod_hoodie",
    name: "休闲连帽卫衣",
    description: "加绒内里，落肩剪裁，舒适保暖。",
    price: 19900,
    stock: 150,
    categoryId: "cat_clothing",
  },
  {
    id: "prod_sneakers",
    name: "轻量运动鞋",
    description: "透气网面鞋身，缓震中底，适合日常通勤。",
    price: 39900,
    stock: 80,
    categoryId: "cat_clothing",
  },
  {
    id: "prod_lamp",
    name: "北欧风台灯",
    description: "三档色温调节，简约木质灯座。",
    price: 15900,
    stock: 60,
    categoryId: "cat_home",
  },
  {
    id: "prod_pillow",
    name: "记忆棉靠枕",
    description: "慢回弹记忆棉，贴合腰背曲线。",
    price: 8900,
    stock: 180,
    categoryId: "cat_home",
  },
  {
    id: "prod_candle",
    name: "香薰蜡烛套装",
    description: "三种自然香型，植物蜡配方，燃烧约 30 小时。",
    price: 11900,
    stock: 100,
    categoryId: "cat_home",
  },
  {
    id: "prod_coffee",
    name: "云南小粒咖啡豆",
    description: "中度烘焙，坚果与巧克力风味，250g 装。",
    price: 6800,
    stock: 220,
    categoryId: "cat_food",
  },
  {
    id: "prod_nuts",
    name: "每日坚果礼盒",
    description: "七种坚果果干独立小包，30 包装。",
    price: 8800,
    stock: 160,
    categoryId: "cat_food",
  },
  {
    id: "prod_cookie",
    name: "手工曲奇饼干",
    description: "黄油曲奇，低糖配方，200g 罐装。",
    price: 4500,
    stock: 140,
    categoryId: "cat_food",
  },
];

// 商品占位图：public/images/products/<id>.svg
const productsWithImages = products.map((product) => ({
  ...product,
  imageUrl: `/images/products/${product.id}.svg`,
}));

async function main() {
  // 开发环境账号：管理员 + 演示会员（累计消费 ¥79,000，心悦1级，支付一笔订单后可升心悦2级）
  const adminPasswordHash = await bcrypt.hash("Admin123456", 10);
  const memberPasswordHash = await bcrypt.hash("Member123456", 10);

  await prisma.user.upsert({
    where: { email: "admin@minimall.local" },
    update: {
      name: "管理员",
      passwordHash: adminPasswordHash,
      role: "ADMIN",
    },
    create: {
      email: "admin@minimall.local",
      name: "管理员",
      passwordHash: adminPasswordHash,
      role: "ADMIN",
    },
  });

  await prisma.user.upsert({
    where: { email: "member@minimall.local" },
    update: {
      name: "演示会员",
      passwordHash: memberPasswordHash,
      memberLevel: 1,
      totalSpent: 7_900_000,
    },
    create: {
      email: "member@minimall.local",
      name: "演示会员",
      passwordHash: memberPasswordHash,
      memberLevel: 1,
      totalSpent: 7_900_000,
    },
  });

  for (const category of categories) {
    const { id, ...data } = category;
    await prisma.category.upsert({
      where: { id },
      update: data,
      create: category,
    });
  }

  for (const product of productsWithImages) {
    const { id, ...data } = product;
    await prisma.product.upsert({
      where: { id },
      update: data,
      create: product,
    });
  }

  console.log("种子数据写入完成：2 个用户、4 个分类、12 个商品");
}

main()
  .catch((error) => {
    console.error("种子数据写入失败：", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
