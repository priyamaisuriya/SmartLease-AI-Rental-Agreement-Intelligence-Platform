const express = require('express');

const router = express.Router();

const auth = require('../middleware/auth');
const requirePermission = require('../middleware/permissions');
const propertyUpload = require('../middleware/propertyUpload');

const {
    createProperty,
    getMyProperties,
    getAvailableProperties,
    getSavedProperties,
    toggleSavedProperty,
    compareProperties,
    getPropertyById,
    updateProperty,
    deleteProperty,
    updatePropertyStatus
} = require('../controllers/propertyController');


// ============================================================
// LANDLORD — CREATE PROPERTY
// ============================================================

router.post(
    '/',
    auth,
    requirePermission('property-create'),
    propertyUpload.fields([{ name: 'images', maxCount: 10 }, { name: 'draftAgreement', maxCount: 1 }]),
    createProperty
);


// ============================================================
// LANDLORD — MY PROPERTIES
// ============================================================

router.get(
    '/my-properties',
    auth,
    requirePermission('property-view'),
    getMyProperties
);


// ============================================================
// TENANT — SEARCH AVAILABLE PROPERTIES
// ============================================================

router.get(
    '/',
    auth,
    requirePermission('property-search'),
    getAvailableProperties
);


// ============================================================
// TENANT — SAVED WISHLIST & COMPARE
// ============================================================

router.get(
    '/saved',
    auth,
    requirePermission('property-view'),
    getSavedProperties
);

router.post(
    '/saved/:propertyId',
    auth,
    requirePermission('property-view'),
    toggleSavedProperty
);

router.get(
    '/compare',
    auth,
    requirePermission('property-view'),
    compareProperties
);


// ============================================================
// VIEW PROPERTY
// ============================================================

router.get(
    '/:id',
    auth,
    requirePermission('property-view'),
    getPropertyById
);


// ============================================================
// LANDLORD — UPDATE OWN PROPERTY
// ============================================================

router.put(
    '/:id',
    auth,
    requirePermission('property-update'),
    propertyUpload.fields([{ name: 'images', maxCount: 10 }, { name: 'draftAgreement', maxCount: 1 }]),
    updateProperty
);


// ============================================================
// LANDLORD — DEACTIVATE OWN PROPERTY
// ============================================================

router.delete(
    '/:id',
    auth,
    requirePermission('property-delete'),
    deleteProperty
);

// ============================================================
// LANDLORD — UPDATE PROPERTY STATUS
// ============================================================

router.patch(
    '/:id/status',
    auth,
    requirePermission('property-update'),
    updatePropertyStatus
);


module.exports = router;