import { system, EquipmentSlot, GameMode } from "@minecraft/server";

const cropGrowthComponent = "acs:crop_growth";

// utils functions

const randomInt = (min, max) =>
  Math.floor(Math.random() * (max - min + 1)) + min;

const randomCropGrowth = (block) => {
  let speed = 1.0;

  const belowBlock = block.below();
  if (belowBlock?.typeId === "minecraft:farmland") {
    const isWet = belowBlock.permutation.getState("moisturized_amount") > 0;
    if (isWet) {
      speed += 1.0;
    }
  }

  const growthChance = Math.floor(25 / speed);
  return randomInt(0, growthChance) === 0;
};

const BlockGrowthComponent = {
  /*
    Aqui crio uma função para ser chamada a cada x Tick (ou seja, tick aleatório),
    é o que vai disparar o crescimento da plantação

    parâmetro { block }: o bloco que tem o componente, ou seja, a plantação
    parâmetro parametros: os parâmetros definidos no componente,
    como o estado de crescimento, o crescimento máximo, etc.
    */
  onRandomTick({ block }, { params }) {
    const growthState = params.growth_state;
    const maxGrowth = params.max_growth;
    const minLightLevel = params.min_light_level;

    if (block.getLightLevel() < minLightLevel) return;

    const { permutation } = block;

    const growth = permutation.getState(growthState) ?? maxGrowth;

    if (growth >= maxGrowth) return;

    if (!randomCropGrowth(block)) {
      return;
    }

    const nextPermutation = permutation.withState(growthState, growth + 1);
    block.setPermutation(nextPermutation);
  },

  onPlayerInteract({ block, dimension, player }, { params }) {
    if (!player) return;
    const equippable = player.getComponent("minecraft:equippable");
    if (!equippable) return;

    const mainhand = equippable.getEquipmentSlot(EquipmentSlot.Mainhand);

    const hasBoneMeal = mainhand.typeId === "minecraft:bone_meal";
    if (!hasBoneMeal) return;

    const growthState = params.growth_state;
    const maxGrowth = params.max_growth;

    const { permutation } = block;

    const growth = permutation.getState(growthState) ?? maxGrowth;
    if (growth >= maxGrowth) return;

    const playerGameMode = player.getGameMode();
    const isCreative = playerGameMode === GameMode.Creative;

    if (!isCreative) {
      if (mainhand.amount > 1) {
        mainhand.amount--;
      } else {
        mainhand.setItem(undefined);
      }
    }

    const growthWithBoneMeal = Math.min(growth + randomInt(2, 5), maxGrowth);
    const nextPermutation = permutation.withState(
      growthState,
      growthWithBoneMeal,
    );
    block.setPermutation(nextPermutation);

    dimension.spawnParticle("minecraft:crop_growth_emitter", block.center());
    dimension.playSound("item.bone_meal.use", block.location);
  },
};

system.beforeEvents.startup.subscribe(({ blockComponentRegistry }) => {
  blockComponentRegistry.registerCustomComponent(
    cropGrowthComponent,
    BlockGrowthComponent,
  );
});
