-- Retiro solicitado: IDs propios de la carga ampliada y libros exactos por ISBN.
-- No borra prestamos, ejemplares ni reservas. Las aprobaciones previas se respetan.
CREATE TABLE catalogo_retiros (
    catalogo_item_id UUID PRIMARY KEY REFERENCES catalogo_items(id)
);
INSERT INTO catalogo_retiros(catalogo_item_id)
SELECT id FROM catalogo_items WHERE id IN (
    'dee6f8cf-255c-3835-8928-fbf0348e0f33', '21353b54-f434-339e-aa05-ffe376aeeda9',
    'abd48d93-305e-3992-96d9-a7cdf821af4e', '56241ff8-a8cf-3b3f-a06e-c7149380cd3e',
    '0b8f9538-5ce4-3cb7-93f2-f6586969e588', '5eb2f55a-bb8a-3de0-a060-0c19f638b4d5',
    '13f87a1c-5a60-3289-884f-777f6123e215', '84fa1b33-c1c8-348e-91d4-a2f640e97615',
    '6a13caa6-5a8a-3a8f-81ff-98cae45ed25c'
) OR (titulo='Introduction to Algorithms' AND isbn='9780262033848')
  OR (titulo='Domain-Driven Design' AND isbn='9780321125217')
  OR (titulo='Database System Concepts' AND isbn='9780073523323');

UPDATE catalogo_items SET activo=FALSE
WHERE id IN (SELECT catalogo_item_id FROM catalogo_retiros)
AND NOT EXISTS (SELECT 1 FROM reservas r WHERE r.catalogo_item_id=catalogo_items.id AND r.estado='APROBADA');
