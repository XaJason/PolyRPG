export enum MapObjectType {
    StartPoint = 0,
    HealthSanctuary = 1,
    CombatSanctuary = 2,
    Flag = 3,
}

export enum ImpassableObjectType {
    HealthSanctuary = MapObjectType.HealthSanctuary,
    CombatSanctuary = MapObjectType.CombatSanctuary,
}
