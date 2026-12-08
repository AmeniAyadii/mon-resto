// Montants en centimes (entiers) pour éviter les erreurs d'arrondi.
module.exports = {
  PORT: Number(process.env.PORT || 3000),
  CURRENCY: process.env.CURRENCY || 'TND',
  TAX_RATE: Number(process.env.TAX_RATE ?? 0.07),            // TVA incluse dans les prix affichés
  DELIVERY_FEE: Number(process.env.DELIVERY_FEE ?? 300),     // frais de livraison
  FREE_DELIVERY_FROM: Number(process.env.FREE_DELIVERY_FROM ?? 5000), // livraison offerte dès ce montant (après remise)
  POINTS_PER_UNIT: 1,                                        // 1 point par unité de devise dépensée
};
