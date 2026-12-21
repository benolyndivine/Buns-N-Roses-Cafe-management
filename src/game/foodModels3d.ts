import * as THREE from 'three';
import { MenuCategory } from './types';

// Shared sleek ceramic/metal materials
const whiteCeramic = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.22, metalness: 0.05 });
const slatePlate = new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.45, metalness: 0.2 });
const breadGold = new THREE.MeshStandardMaterial({ color: 0xe6a149, roughness: 0.65 });
const sauceRed = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 });
const cheeseYellow = new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.42 });
const herbGreen = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.55 });
const pastaYellow = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.48 });

export function buildFoodModel3D(category: MenuCategory, scale = 1.0): THREE.Group {
  const g = new THREE.Group();

  switch (category) {
    case 'Sweet Endings': {
      // Elegant dessert plate with layered cake slice & strawberry/cherry crown!
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.32, 0.04, 16), whiteCeramic);
      plate.position.y = 0.02;
      g.add(plate);
      const sponge = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.22, 0.26),
        new THREE.MeshStandardMaterial({ color: 0x5c2d16, roughness: 0.6 })
      );
      sponge.position.y = 0.14;
      g.add(sponge);
      const cream = new THREE.Mesh(
        new THREE.BoxGeometry(0.33, 0.07, 0.27),
        new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.38 })
      );
      cream.position.y = 0.26;
      g.add(cream);
      const berry = new THREE.Mesh(
        new THREE.SphereGeometry(0.065, 8, 8),
        new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.3 })
      );
      berry.position.set(0, 0.33, 0);
      g.add(berry);
      break;
    }

    case 'Pizza': {
      // Wooden pizza peel/plate + golden crust + tomato + cheese + pepperoni + basil!
      const tray = new THREE.Mesh(
        new THREE.CylinderGeometry(0.46, 0.44, 0.06, 18),
        new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.72 })
      );
      g.add(tray);

      const crust = new THREE.Mesh(new THREE.CylinderGeometry(0.41, 0.4, 0.08, 18), breadGold);
      crust.position.y = 0.05;
      g.add(crust);

      const sauce = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.085, 18), sauceRed);
      sauce.position.y = 0.056;
      g.add(sauce);

      const cheese = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.092, 18), cheeseYellow);
      cheese.position.y = 0.06;
      g.add(cheese);

      // Pepperoni & basil dots
      const pepMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.4 });
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI * 2 * i) / 6;
        const pep = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.03, 10), pepMat);
        pep.position.set(Math.cos(a) * 0.18, 0.115, Math.sin(a) * 0.18);
        g.add(pep);
      }
      const basil = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.02, 0.05), herbGreen);
      basil.position.set(0, 0.12, 0);
      basil.rotation.y = 0.6;
      g.add(basil);
      break;
    }

    case 'Pasta': {
      // Wide white ceramic bowl + swirled pasta strands + creamy/pink sauce mound + parsley
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.22, 0.2, 16), whiteCeramic);
      bowl.position.y = 0.1;
      g.add(bowl);

      const mound = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 8), pastaYellow);
      mound.scale.set(1.0, 0.45, 1.0);
      mound.position.y = 0.18;
      g.add(mound);

      // Swirled noodle torus
      const swirl = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.05, 8, 14), pastaYellow);
      swirl.rotation.x = Math.PI / 2;
      swirl.position.y = 0.23;
      g.add(swirl);

      const sauceDot = new THREE.Mesh(
        new THREE.SphereGeometry(0.13, 10, 8),
        new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.35 })
      );
      sauceDot.scale.y = 0.55;
      sauceDot.position.y = 0.26;
      g.add(sauceDot);

      const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.025, 0.045), herbGreen);
      leaf.position.set(0.05, 0.33, 0);
      g.add(leaf);
      break;
    }

    case 'Mocktail': {
      // Tall clear glass tumbler + vivid Pink Lagoon / Sunrise gradient liquid + ice + lime + straw!
      const glass = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.12, 0.48, 14),
        new THREE.MeshStandardMaterial({
          color: 0xe0f2fe,
          transparent: true,
          opacity: 0.42,
          roughness: 0.1,
          metalness: 0.2,
        })
      );
      glass.position.y = 0.24;
      g.add(glass);

      const liquid = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.11, 0.36, 14),
        new THREE.MeshStandardMaterial({
          color: 0xec4899,
          emissive: 0x9d174d,
          emissiveIntensity: 0.28,
          transparent: true,
          opacity: 0.9,
          roughness: 0.18,
        })
      );
      liquid.position.y = 0.19;
      g.add(liquid);

      // Lime wheel on rim
      const lime = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09, 0.09, 0.03, 10),
        new THREE.MeshStandardMaterial({ color: 0x84cc16, roughness: 0.4 })
      );
      lime.position.set(0.13, 0.46, 0);
      lime.rotation.z = 1.1;
      g.add(lime);

      // Straw
      const straw = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.018, 0.34, 6),
        new THREE.MeshStandardMaterial({ color: 0xfef08a })
      );
      straw.position.set(-0.04, 0.45, 0);
      straw.rotation.z = 0.25;
      g.add(straw);
      break;
    }

    case 'Coffee': {
      // Saucer + ceramic cup + dark espresso + latte foam dot
      const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.04, 14), whiteCeramic);
      saucer.position.y = 0.02;
      g.add(saucer);

      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.24, 14), whiteCeramic);
      cup.position.y = 0.15;
      g.add(cup);

      const coffee = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.14, 0.03, 14),
        new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.28 })
      );
      coffee.position.y = 0.265;
      g.add(coffee);

      const foam = new THREE.Mesh(
        new THREE.CircleGeometry(0.07, 10),
        new THREE.MeshStandardMaterial({ color: 0xfef3c7 })
      );
      foam.rotation.x = -Math.PI / 2;
      foam.position.y = 0.282;
      g.add(foam);
      break;
    }

    case 'Teas & more': {
      // Vibrant Matcha Latte glass!
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.12, 0.36, 12), whiteCeramic);
      cup.position.y = 0.18;
      g.add(cup);
      const matcha = new THREE.Mesh(
        new THREE.CylinderGeometry(0.13, 0.13, 0.04, 12),
        new THREE.MeshStandardMaterial({ color: 0x65a30d, roughness: 0.35 })
      );
      matcha.position.y = 0.355;
      g.add(matcha);
      break;
    }

    case 'Sandwich': {
      // Plate + stacked focaccia/milk bread sando with green lettuce & melted cheese!
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.34, 0.05, 16), whiteCeramic);
      plate.position.y = 0.025;
      g.add(plate);

      const botBread = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.09, 0.32), breadGold);
      botBread.position.y = 0.09;
      g.add(botBread);
      const lettuce = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.04, 0.34), herbGreen);
      lettuce.position.y = 0.15;
      g.add(lettuce);
      const cheese = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.035, 0.31), cheeseYellow);
      cheese.position.y = 0.185;
      g.add(cheese);
      const tomato = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.035, 0.28), sauceRed);
      tomato.position.y = 0.215;
      g.add(tomato);
      const topBread = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.1, 0.32), breadGold);
      topBread.position.y = 0.275;
      g.add(topBread);
      break;
    }

    case 'To Start': {
      // Iconic red fry box overflowing with golden crispy fries!
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.26, 0.18),
        new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.45 })
      );
      box.position.y = 0.13;
      g.add(box);

      for (let i = -2; i <= 2; i++) {
        const fry = new THREE.Mesh(
          new THREE.BoxGeometry(0.045, 0.22 + Math.abs(i) * 0.015, 0.045),
          pastaYellow
        );
        fry.position.set(i * 0.048, 0.3, (i % 2) * 0.028);
        fry.rotation.z = i * -0.09;
        g.add(fry);
      }
      break;
    }

    case 'Soups': {
      // Deep soup bowl + creamy broth + diagonal garlic breadstick!
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.18, 0.24, 14), whiteCeramic);
      bowl.position.y = 0.12;
      g.add(bowl);
      const broth = new THREE.Mesh(
        new THREE.CylinderGeometry(0.26, 0.26, 0.03, 14),
        new THREE.MeshStandardMaterial({ color: 0xd6a76c, roughness: 0.28 })
      );
      broth.position.y = 0.23;
      g.add(broth);
      const stick = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.07, 0.09), breadGold);
      stick.position.set(0.16, 0.29, 0.04);
      stick.rotation.z = 0.32;
      g.add(stick);
      break;
    }

    case 'Salads': {
      // Bowl filled with crisp greens, feta cubes & cherry tomatoes
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.2, 0.18, 14), whiteCeramic);
      bowl.position.y = 0.09;
      g.add(bowl);
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI * 2 * i) / 6;
        const l = new THREE.Mesh(new THREE.DodecahedronGeometry(0.12, 0), herbGreen);
        l.position.set(Math.cos(a) * 0.14, 0.2, Math.sin(a) * 0.14);
        g.add(l);
      }
      const tom = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), sauceRed);
      tom.position.set(0.08, 0.27, 0.06);
      g.add(tom);
      const feta = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.08), whiteCeramic);
      feta.position.set(-0.08, 0.27, -0.05);
      g.add(feta);
      break;
    }

    case 'Rice': {
      // Divided bowl: fluffy white jasmine rice dome + emerald green curry!
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.22, 0.19, 16), whiteCeramic);
      bowl.position.y = 0.095;
      g.add(bowl);
      const rice = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 8), whiteCeramic);
      rice.scale.set(1, 0.65, 1);
      rice.position.set(-0.1, 0.19, 0);
      g.add(rice);
      const curry = new THREE.Mesh(
        new THREE.CylinderGeometry(0.17, 0.17, 0.06, 12),
        new THREE.MeshStandardMaterial({ color: 0x65a30d, roughness: 0.3 })
      );
      curry.position.set(0.12, 0.18, 0.03);
      g.add(curry);
      break;
    }

    case 'Big Plates':
    default: {
      // Dark matte slate plate + seared steak/piccata + mashed potato + veggies
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.39, 0.05, 18), slatePlate);
      plate.position.y = 0.025;
      g.add(plate);
      const steak = new THREE.Mesh(
        new THREE.BoxGeometry(0.36, 0.13, 0.26),
        new THREE.MeshStandardMaterial({ color: 0x5c2d16, roughness: 0.6 })
      );
      steak.position.set(-0.1, 0.1, 0.04);
      g.add(steak);
      const mash = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 10, 8),
        new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.6 })
      );
      mash.scale.y = 0.65;
      mash.position.set(0.19, 0.1, -0.08);
      g.add(mash);
      const veg = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), herbGreen);
      veg.position.set(0.18, 0.09, 0.14);
      g.add(veg);
      break;
    }
  }

  g.scale.setScalar(scale);
  return g;
}

export const CATEGORY_COLOR: Record<MenuCategory, string> = {
  Pizza: '#f59e0b',
  Pasta: '#f43f5e',
  'Sweet Endings': '#ec4899',
  Mocktail: '#d946ef',
  Coffee: '#92400e',
  'Teas & more': '#65a30d',
  Sandwich: '#eab308',
  'To Start': '#ef4444',
  Soups: '#d97706',
  Salads: '#22c55e',
  Rice: '#84cc16',
  'Big Plates': '#78350f',
};
