const { findAllResources, createResource } = require('../models/resourceModel');

async function listResources(req, res) {
  res.json(await findAllResources());
}

async function addResource(req, res) {
  const { resource_name, resource_type, location } = req.body;

  const resourceId = await createResource({
    resourceName: resource_name,
    resourceType: resource_type,
    location: location || null
  });

  res.status(201).json({ resource_id: resourceId });
}

module.exports = { listResources, addResource };
