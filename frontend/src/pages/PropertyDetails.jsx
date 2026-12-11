import React, {
  useEffect,
  useState
} from 'react';

import {
  useNavigate,
  useParams,
  Link
} from 'react-router-dom';

import {
  ArrowLeft,
  ArrowLeftRight,
  MapPin,
  Calendar,
  Home,
  User,
  CreditCard,
  CheckCircle,
  XCircle,
  Loader2,
  FileText,
  Mail,
  Download,
  MessageSquare,
  Heart,
  Check
} from 'lucide-react';

import api from '../services/api';
import PropertyImageGallery from '../components/common/PropertyImageGallery';
import {
  getCompareIds,
  subscribeCompareIds,
  toggleCompareId
} from '../utils/propertyCompare';


const PropertyDetails = () => {

  const {
    id
  } = useParams();

  const navigate =
    useNavigate();


  // ============================================================
  // PROPERTY
  // ============================================================

  const [
    property,
    setProperty
  ] = useState(null);

  const [
    loading,
    setLoading
  ] = useState(true);

  const [
    error,
    setError
  ] = useState('');


  // ============================================================
  // RENTAL
  // ============================================================

  const [
    rental,
    setRental
  ] = useState(null);

  const [
    rentalLoading,
    setRentalLoading
  ] = useState(true);


  // ============================================================
  // BOOKING
  // ============================================================

  const [
    booking,
    setBooking
  ] = useState(false);

  const [
    bookingMessage,
    setBookingMessage
  ] = useState('');


  // ============================================================
  // PAYMENT
  // ============================================================

  const [
    payment,
    setPayment
  ] = useState(null);

  const [
    paymentLoading,
    setPaymentLoading
  ] = useState(false);

  const [
    showPaymentModal,
    setShowPaymentModal
  ] = useState(false);

  const [
    paymentMethod,
    setPaymentMethod
  ] = useState('mock_card');

  const [
    paymentMessage,
    setPaymentMessage
  ] = useState('');

  const [
    paymentResult,
    setPaymentResult
  ] = useState('');


  // ============================================================
  // INVOICE
  // ============================================================

  const [
    invoiceMessage,
    setInvoiceMessage
  ] = useState('');

  const [
    invoiceEmailSent,
    setInvoiceEmailSent
  ] = useState(false);


  // ============================================================
  // RENTAL DATES
  // ============================================================

  const [
    startDate,
    setStartDate
  ] = useState('');

  const [
    endDate,
    setEndDate
  ] = useState('');

  const [
    acknowledgedConditions,
    setAcknowledgedConditions
  ] = useState(false);

  // ============================================================
  // CONDITIONS ANALYSIS
  // ============================================================

  const [
    conditionsAnalysis,
    setConditionsAnalysis
  ] = useState(null);

  const [
    isAnalyzingConditions,
    setIsAnalyzingConditions
  ] = useState(false);

  const [isSaved, setIsSaved] = useState(false);
  const [savingWishlist, setSavingWishlist] = useState(false);
  const [compareIds, setCompareIds] = useState(() => getCompareIds());
  const [compareNotice, setCompareNotice] = useState('');


  // ============================================================
  // TODAY
  // ============================================================

  const today =
    new Date()
      .toISOString()
      .split('T')[0];


  // ============================================================
  // FETCH PROPERTY
  // ============================================================

  useEffect(() => {

    const fetchProperty =
      async () => {

        try {

          setLoading(true);
          setError('');

          const response =
            await api.get(
              `/properties/${id}`
            );

          setProperty(
            response.data
          );

        } catch (err) {

          console.error(
            'Property details error:',
            err
          );

          setError(
            err.response?.data?.message ||
            'Failed to load property details.'
          );

        } finally {

          setLoading(false);

        }
      };


    if (id) {
      fetchProperty();
    }

  }, [id]);

  useEffect(() => {
    const loadSavedStatus = async () => {
      try {
        const res = await api.get('/properties/saved');
        const ids = res.data?.savedIds || [];
        setIsSaved(ids.includes(id));
      } catch {
        // Non-blocking
      }
    };
    if (id) loadSavedStatus();
    return subscribeCompareIds(setCompareIds);
  }, [id]);

  const handleToggleWishlist = async () => {
    if (!id || savingWishlist) return;
    const prev = isSaved;
    setIsSaved(!prev);
    setSavingWishlist(true);
    try {
      const res = await api.post(`/properties/saved/${id}`);
      setIsSaved(Boolean(res.data?.saved));
    } catch {
      setIsSaved(prev);
      setCompareNotice('Could not update wishlist. Please try again.');
    } finally {
      setSavingWishlist(false);
    }
  };

  const handleToggleCompare = () => {
    if (!id) return;
    const res = toggleCompareId(id);
    if (!res.ok && res.reason === 'max') {
      setCompareNotice('You can compare up to 3 properties at a time.');
      return;
    }
    setCompareNotice('');
  };


  // ============================================================
  // FETCH TENANT RENTAL + PAYMENT
  // ============================================================

  useEffect(() => {

    const fetchRental =
      async () => {

        try {

          setRentalLoading(true);

          const response =
            await api.get(
              '/rentals/my-rentals'
            );

          const rentals =
            response.data?.rentals ||
            response.data ||
            [];


          if (!Array.isArray(rentals)) {

            setRental(null);
            setPayment(null);

            return;
          }


          // ----------------------------------------------------
          // FIND RENTAL FOR THIS PROPERTY
          // ----------------------------------------------------

          const propertyRental =
            rentals.find(
              (item) => {

                const propertyId =
                  typeof item.property === 'object'
                    ? item.property?._id
                    : item.property;

                return (
                  propertyId?.toString() ===
                  id?.toString()
                );

              }
            );


          setRental(
            propertyRental || null
          );


          // ----------------------------------------------------
          // PAYMENT STATUS
          // ----------------------------------------------------

          if (
            propertyRental &&
            propertyRental.status === 'active'
          ) {

            try {

              const paymentResponse =
                await api.get(
                  `/payments/status/${propertyRental._id}`
                );


              if (
                paymentResponse.data?.hasPayment &&
                paymentResponse.data?.payment
              ) {

                const paymentData =
                  paymentResponse.data.payment;

                setPayment(
                  paymentData
                );


                // ------------------------------------------------
                // INVOICE STATUS
                // ------------------------------------------------

                setInvoiceEmailSent(
                  Boolean(
                    paymentData.invoiceEmailSent ||
                    paymentData.invoiceEmailSentAt
                  )
                );

              } else {

                setPayment(null);
                setInvoiceEmailSent(false);

              }

            } catch (paymentError) {

              console.error(
                'Payment status error:',
                paymentError
              );

              setPayment(null);
              setInvoiceEmailSent(false);

            }

          } else {

            setPayment(null);
            setInvoiceEmailSent(false);

          }

        } catch (err) {

          console.error(
            'Rental status error:',
            err
          );

          setRental(null);
          setPayment(null);
          setInvoiceEmailSent(false);

        } finally {

          setRentalLoading(false);

        }

      };


    if (id) {
      fetchRental();
    }

  }, [id]);


  // ============================================================
  // ANALYZE CONDITIONS
  // ============================================================

  const [analysisError, setAnalysisError] = useState('');

  const handleAnalyzeConditions = async () => {
    if (
      typeof property?.conditions !== 'string' ||
      !property.conditions.trim()
    ) {
      setAnalysisError('No property conditions available.');
      return;
    }

    try {
      setIsAnalyzingConditions(true);
      setAnalysisError('');

      const response = await api.post(
        '/ai/conditions/analyze',
        { conditions: property.conditions }
      );

      setConditionsAnalysis(response.data.analysis);
    } catch (err) {
      console.error('Failed to analyze conditions:', err);

      setAnalysisError(
        err.response?.data?.message ||
        'Unable to analyze conditions. Please try again.'
      );
    } finally {
      setIsAnalyzingConditions(false);
    }
  };

  // ============================================================
  // BOOK PROPERTY
  // ============================================================

  const handleBookProperty =
    async () => {

      setBookingMessage('');


      // --------------------------------------------------------
      // DATE VALIDATION
      // --------------------------------------------------------

      if (!startDate) {

        setBookingMessage(
          'Please select a rental start date.'
        );

        return;
      }


      if (!endDate) {

        setBookingMessage(
          'Please select a rental end date.'
        );

        return;
      }


      const [startYear, startMonth, startDay] = startDate.split('-');
      const start = new Date(startYear, startMonth - 1, startDay);
      start.setHours(0, 0, 0, 0);

      const [endYear, endMonth, endDay] = endDate.split('-');
      const end = new Date(endYear, endMonth - 1, endDay);
      end.setHours(0, 0, 0, 0);


      if (
        Number.isNaN(
          start.getTime()
        ) ||
        Number.isNaN(
          end.getTime()
        )
      ) {

        setBookingMessage(
          'Please select valid rental dates.'
        );

        return;
      }


      if (end <= start) {

        setBookingMessage(
          'Rental end date must be after the start date.'
        );

        return;
      }

      if (property.availableFrom) {
        const availableFrom = new Date(property.availableFrom);
        availableFrom.setHours(0, 0, 0, 0);
        if (start < availableFrom) {
          setBookingMessage(`Property is not available until ${availableFrom.toLocaleDateString()}.`);
          return;
        }
      }

      const exactDurationMonths = (end - start) / (1000 * 60 * 60 * 24 * 30.44);
      const minDuration = property.minDuration || 1;
      const maxDuration = property.maxDuration || 120;

      if (exactDurationMonths < minDuration - 0.1) {
        setBookingMessage(`Minimum rental duration is ${minDuration} month(s).`);
        return;
      }

      if (exactDurationMonths > maxDuration + 0.1) {
        setBookingMessage(`Maximum rental duration is ${maxDuration} month(s).`);
        return;
      }


      try {

        setBooking(true);


        if (property.conditions && property.conditions.trim() !== '') {
          if (!acknowledgedConditions) {
            setBookingMessage('Please read and acknowledge the property conditions first.');
            setBooking(false);
            return;
          }
        }

        const response =
          await api.post(
            '/rentals/book',
            {
              propertyId:
                property._id,

              startDate,

              endDate,

              acknowledgedConditions
            }
          );


        setBookingMessage(
          response.data?.message ||
          'Rental request sent successfully.'
        );


        // ------------------------------------------------------
        // REFRESH RENTAL
        // ------------------------------------------------------

        const rentalsResponse =
          await api.get(
            '/rentals/my-rentals'
          );

        const rentals =
          rentalsResponse.data?.rentals ||
          rentalsResponse.data ||
          [];


        const latestRental =
          rentals.find(
            (item) => {

              const propertyId =
                typeof item.property === 'object'
                  ? item.property?._id
                  : item.property;

              return (
                propertyId?.toString() ===
                id?.toString()
              );

            }
          );


        setRental(
          latestRental || null
        );


        // ------------------------------------------------------
        // GO TO MY RENTALS
        // ------------------------------------------------------

        setTimeout(() => {

          navigate('/rentals');

        }, 1200);

      } catch (err) {

        console.error(
          'Booking error:',
          err
        );

        setBookingMessage(
          err.response?.data?.message ||
          'Failed to send rental request.'
        );

      } finally {

        setBooking(false);

      }

    };


  // ============================================================
  // CREATE MOCK PAYMENT ORDER
  // ============================================================

  const handleStartPayment =
    async () => {

      setPaymentMessage('');
      setPaymentResult('');
      setInvoiceMessage('');


      if (!rental) {

        setPaymentMessage(
          'Rental request not found.'
        );

        return;
      }


      // --------------------------------------------------------
      // PAYMENT ONLY AFTER APPROVAL
      // --------------------------------------------------------

      if (
        rental.status !== 'agreement_accepted' && rental.status !== 'payment_pending'
      ) {

        setPaymentMessage(
          'Payment is available only after you accept the agreement.'
        );

        return;
      }


      // --------------------------------------------------------
      // ALREADY PAID
      // --------------------------------------------------------

      if (
        payment?.paymentStatus === 'paid'
      ) {

        setPaymentMessage(
          'Payment has already been completed.'
        );

        return;
      }


      try {

        setPaymentLoading(true);


        const response =
          await api.post(
            '/payments/create-order',
            {
              rentalId:
                rental._id
            }
          );


        const order =
          response.data?.order;


        if (!order) {

          throw new Error(
            'Payment order was not created.'
          );

        }


        // ------------------------------------------------------
        // SAVE PAYMENT ORDER
        // ------------------------------------------------------

        setPayment({

          ...order,

          paymentId:
            order.paymentId,

          paymentStatus:
            'created'

        });


        setPaymentMessage('');
        setPaymentResult('');
        setInvoiceMessage('');


        // ------------------------------------------------------
        // OPEN MOCK RAZORPAY
        // ------------------------------------------------------

        setShowPaymentModal(
          true
        );

      } catch (err) {

        console.error(
          'Payment order error:',
          err
        );

        setPaymentMessage(
          err.response?.data?.message ||
          'Unable to start payment.'
        );

      } finally {

        setPaymentLoading(false);

      }

    };


  // ============================================================
  // PROCESS MOCK PAYMENT
  // ============================================================

  const handleMockPayment =
    async (result) => {

      setPaymentMessage('');
      setPaymentResult('');
      setInvoiceMessage('');


      // --------------------------------------------------------
      // PAYMENT ID CHECK
      // --------------------------------------------------------

      if (!payment?.paymentId) {

        setPaymentMessage(
          'Payment order is missing. Please click Pay Now again.'
        );

        return;
      }


      try {

        setPaymentLoading(true);


        const response =
          await api.post(
            '/payments/process',
            {

              paymentId:
                payment.paymentId,

              paymentMethod,

              result

            }
          );


        // ------------------------------------------------------
        // SUCCESS
        // ------------------------------------------------------

        if (
          result === 'success'
        ) {

          const paidPayment =
            response.data?.payment;


          if (!paidPayment) {

            throw new Error(
              'Payment response was not received.'
            );

          }


          // ----------------------------------------------------
          // SAVE PAYMENT
          // ----------------------------------------------------

          setPayment({

            ...paidPayment,

            paymentId:
              paidPayment.paymentId ||
              paidPayment._id,

            paymentStatus:
              'paid'

          });


          // ----------------------------------------------------
          // PAYMENT SUCCESS
          // ----------------------------------------------------

          setPaymentResult(
            'success'
          );


          setPaymentMessage(
            response.data?.message ||
            'Payment successful! Your initial rent and security deposit have been paid.'
          );


          // ----------------------------------------------------
          // INVOICE INFORMATION
          // ----------------------------------------------------

          const invoiceGenerated =
            Boolean(
              paidPayment.invoiceGenerated ||
              paidPayment.invoiceNumber
            );


          const emailSent =
            Boolean(
              paidPayment.invoiceEmailSent ||
              paidPayment.invoiceEmailSentAt
            );


          setInvoiceEmailSent(
            emailSent
          );


          if (invoiceGenerated) {

            if (emailSent) {

              setInvoiceMessage(
                `Invoice ${paidPayment.invoiceNumber || ''} generated and sent to your registered email successfully.`
              );

            } else {

              setInvoiceMessage(
                `Invoice ${paidPayment.invoiceNumber || ''} generated successfully. Email delivery could not be confirmed.`
              );

            }

          } else {

            setInvoiceMessage(
              'Payment completed, but invoice generation could not be confirmed.'
            );

          }


          // ----------------------------------------------------
          // CLOSE MODAL
          // ----------------------------------------------------

          setTimeout(() => {

            setShowPaymentModal(
              false
            );

          }, 2500);

        }

      } catch (err) {

        console.error(
          'Mock payment error:',
          err
        );


        setPaymentResult(
          'failed'
        );


        setPaymentMessage(
          err.response?.data?.message ||
          'Mock payment failed.'
        );

      } finally {

        setPaymentLoading(false);

      }

    };


  // ============================================================
  // CLOSE PAYMENT MODAL
  // ============================================================

  const closePaymentModal =
    () => {

      if (paymentLoading) {
        return;
      }


      setShowPaymentModal(
        false
      );

      setPaymentMessage('');
      setPaymentResult('');

    };


  // ============================================================
  // DOWNLOAD INVOICE
  // ============================================================

  const handleDownloadInvoice =
    async () => {

      if (
        !payment?.invoiceNumber
      ) {

        setInvoiceMessage(
          'Invoice is not available yet.'
        );

        return;
      }


      try {

        setPaymentLoading(true);


        /*
         * The backend should expose an invoice download route
         * if you want browser download from this button.
         *
         * Example:
         * GET /payments/invoice/:paymentId
         */

        const response =
          await api.get(
            `/payments/invoice/${payment.paymentId}`,
            {
              responseType: 'blob'
            }
          );


        const blob =
          new Blob(
            [response.data],
            {
              type: 'application/pdf'
            }
          );


        const url =
          window.URL.createObjectURL(
            blob
          );


        const link =
          document.createElement('a');

        link.href = url;

        link.download =
          `${payment.invoiceNumber}.pdf`;

        document.body.appendChild(
          link
        );

        link.click();

        link.remove();

        window.URL.revokeObjectURL(
          url
        );

      } catch (err) {

        console.error(
          'Invoice download error:',
          err
        );

        let errorMessage = 'Invoice download is not available yet.';

        if (
          err.response?.data instanceof Blob &&
          err.response.data.type === 'application/json'
        ) {
          try {
            const text = await err.response.data.text();
            const json = JSON.parse(text);
            errorMessage = json.message || errorMessage;
          } catch (e) {
            // Ignore parse error
          }
        } else if (err.response?.data?.message) {
          errorMessage = err.response.data.message;
        }

        setInvoiceMessage(errorMessage);

      } finally {

        setPaymentLoading(false);

      }

    };


  // ============================================================
  // LOADING
  // ============================================================

  if (loading) {

    return (

      <div className="min-h-screen bg-paper flex items-center justify-center">

        <p className="text-ink-muted">

          Loading property...

        </p>

      </div>

    );

  }


  // ============================================================
  // ERROR
  // ============================================================

  if (
    error ||
    !property
  ) {

    return (

      <div className="min-h-screen bg-paper flex flex-col items-center justify-center px-6">

        <h2 className="text-2xl font-semibold text-ink mb-2">

          Property Not Found

        </h2>


        <p className="text-ink-muted mb-6">

          {error ||
            'The requested property could not be found.'}

        </p>


        <button
          onClick={() =>
            navigate('/properties')
          }
          className="px-5 py-2.5 bg-ink text-white rounded-lg"
        >

          Back to Properties

        </button>

      </div>

    );

  }


  // ============================================================
  // PAYMENT AMOUNT
  // ============================================================

  const monthlyRent =
    Number(
      rental?.monthlyRent ??
      property.monthlyRent ??
      0
    );


  const securityDeposit =
    Number(
      rental?.securityDeposit ??
      property.securityDeposit ??
      0
    );


  const initialPayment =
    monthlyRent +
    securityDeposit;


  // ============================================================
  // PAGE
  // ============================================================

  return (

    <div className="min-h-screen bg-paper px-6 py-8">

      <div className="max-w-6xl mx-auto">


        {/* BACK */}

        <button
          onClick={() =>
            navigate('/properties')
          }
          className="flex items-center gap-2 text-ink-muted hover:text-ink mb-6"
        >

          <ArrowLeft size={18} />

          Back to Properties

        </button>


        {/* PROPERTY IMAGES */}

        <div className="mb-8">
          <PropertyImageGallery
            images={property.images || []}
            title={property.title || 'Property'}
            heightClass="h-[380px]"
            roundedClass="rounded-2xl"
          />
        </div>


        {/* MAIN */}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">


          {/* LEFT */}

          <div className="lg:col-span-2">


            {/* BASIC INFORMATION */}

            <div className="bg-white rounded-2xl p-7 mb-6">

              <div className="flex flex-wrap items-start justify-between gap-4 mb-4">

                <div className="min-w-0 flex-1">

                  <h1 className="text-3xl font-semibold text-ink">

                    {property.title}

                  </h1>


                  <div className="flex items-center gap-2 text-ink-muted mt-2">

                    <MapPin size={17} />

                    <span>

                      {property.address}

                      {property.city
                        ? `, ${property.city}`
                        : ''}

                      {property.state
                        ? `, ${property.state}`
                        : ''}

                    </span>

                  </div>

                </div>


                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleToggleWishlist}
                    disabled={savingWishlist}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                      isSaved
                        ? 'bg-risk-red-bg border-risk-red/30 text-risk-red'
                        : 'bg-paper border-border text-ink hover:bg-paper-card'
                    }`}
                  >
                    <Heart className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`} />
                    <span>{isSaved ? 'Saved' : 'Save'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleToggleCompare}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                      compareIds.includes(id)
                        ? 'bg-lease-50 border-lease-500 text-lease-700'
                        : 'bg-paper border-border text-ink hover:bg-paper-card'
                    }`}
                  >
                    {compareIds.includes(id) ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Comparing</span>
                      </>
                    ) : (
                      <>
                        <ArrowLeftRight className="w-3.5 h-3.5" />
                        <span>Compare</span>
                      </>
                    )}
                  </button>

                  {compareIds.length >= 2 && (
                    <Link
                      to={`/compare?ids=${compareIds.join(',')}`}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold bg-ink text-paper hover:bg-ink-dark"
                    >
                      View Comparison ({compareIds.length})
                    </Link>
                  )}

                  <span
                    className={`px-3 py-1.5 rounded-full text-sm ${property.status === 'available'
                        ? 'bg-green-100 text-green-700'
                        : 'bg-gray-100 text-gray-600'
                      }`}
                  >

                    {property.status}

                  </span>
                </div>

              </div>

              {compareNotice && (
                <div className="mb-4 px-3 py-2 rounded-lg bg-risk-amber-bg border border-risk-amber/30 text-xs text-ink flex items-center justify-between gap-2">
                  <span>{compareNotice}</span>
                  <button
                    type="button"
                    onClick={() => setCompareNotice('')}
                    className="text-text-muted hover:text-ink cursor-pointer"
                  >
                    Dismiss
                  </button>
                </div>
              )}


              <p className="text-ink-muted leading-7">

                {property.description ||
                  'No description available.'}

              </p>

            </div>


            {/* PROPERTY DETAILS */}

            <div className="bg-white rounded-2xl p-7 mb-6">

              <h2 className="text-xl font-semibold text-ink mb-5">

                Property Details

              </h2>


              <div className="grid grid-cols-2 md:grid-cols-3 gap-6">


                <div>

                  <p className="text-sm text-ink-muted">
                    Property Type
                  </p>

                  <p className="font-medium capitalize">
                    {property.propertyType}
                  </p>

                </div>


                <div>

                  <p className="text-sm text-ink-muted">
                    Bedrooms
                  </p>

                  <p className="font-medium">
                    {property.bedrooms}
                  </p>

                </div>


                <div>

                  <p className="text-sm text-ink-muted">
                    Bathrooms
                  </p>

                  <p className="font-medium">
                    {property.bathrooms}
                  </p>

                </div>


                <div>

                  <p className="text-sm text-ink-muted">
                    Area
                  </p>

                  <p className="font-medium">
                    {property.area} sq.ft.
                  </p>

                </div>


                <div>

                  <p className="text-sm text-ink-muted">
                    Furnishing
                  </p>

                  <p className="font-medium capitalize">

                    {property.furnishing
                      ? property.furnishing.replace(
                        '_',
                        ' '
                      )
                      : 'Not specified'}

                  </p>

                </div>


                <div>

                  <p className="text-sm text-ink-muted">
                    Pincode
                  </p>

                  <p className="font-medium">
                    {property.pincode}
                  </p>

                </div>


              </div>

            </div>


            {/* RENTAL CONDITIONS */}

            {property.conditions && (
              <div className="bg-white rounded-2xl p-7 mb-6">
                <div className="flex justify-between items-center mb-5">
                  <h2 className="text-xl font-semibold text-ink">
                    Rental Conditions & Rules
                  </h2>
                  <button
                    onClick={handleAnalyzeConditions}
                    disabled={isAnalyzingConditions}
                    className="flex items-center gap-2 text-sm px-4 py-2 bg-purple-50 text-purple-700 hover:bg-purple-100 rounded-lg transition-colors font-medium"
                  >
                    {isAnalyzingConditions ? (
                      <Loader2 size={16} className="animate-spin" />
                    ) : (
                      <FileText size={16} />
                    )}
                    {isAnalyzingConditions ? 'Analyzing...' : 'AI Analyze'}
                  </button>
                </div>

                {conditionsAnalysis ? (
                  <div className="mb-6 p-5 bg-purple-50 border border-purple-100 rounded-xl">
                    <h3 className="text-sm font-semibold text-purple-900 mb-3 flex items-center gap-2">
                      <FileText size={16} />
                      AI Analysis Summary
                    </h3>
                    <div className="text-purple-800 text-sm leading-relaxed whitespace-pre-wrap">
                      {conditionsAnalysis}
                    </div>
                    <p className="mt-4 text-xs text-purple-700 italic border-t border-purple-200 pt-3">
                      <strong>Disclaimer:</strong> This AI-generated summary is for informational purposes to help you understand the property conditions. It is not professional legal advice. Always review the full conditions provided by the landlord below.
                    </p>
                  </div>
                ) : null}

                <div className="text-ink-muted leading-7 whitespace-pre-wrap">
                  {property.conditions}
                </div>
              </div>
            )}

            {/* LANDLORD */}

            <div className="bg-white rounded-2xl p-7">

              <h2 className="text-xl font-semibold text-ink mb-5">

                Landlord

              </h2>


              <div className="flex items-center gap-4">

                <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center">

                  <User size={22} />

                </div>


                <div>

                  <p className="font-medium text-ink">

                    {property.landlord?.name ||
                      'Landlord'}

                  </p>


                  <p className="text-sm text-ink-muted">

                    {property.landlord?.email ||
                      ''}

                  </p>


                  {property.landlord?.phone && (

                    <p className="text-sm text-ink-muted">

                      {property.landlord.phone}

                    </p>

                  )}

                </div>

              </div>

              {property.landlord?._id && (
                <button
                  type="button"
                  onClick={() => {
                    navigate(`/messages?recipient=${property.landlord._id}&property=${property._id}`);
                  }}
                  className="mt-5 w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-ink-dark to-[#101a2e] text-white rounded-xl text-sm font-medium hover:opacity-95 shadow-sm transition-all"
                >
                  <MessageSquare className="w-4 h-4 text-gold" />
                  <span>Chat with Landlord</span>
                </button>
              )}

            </div>


          </div>


          {/* RIGHT */}

          <div>

            <div className="bg-white rounded-2xl p-7 sticky top-6">


              {/* RENT */}

              <p className="text-sm text-ink-muted mb-1">

                Monthly Rent

              </p>


              <p className="text-3xl font-semibold text-ink mb-6">

                ₹
                {Number(
                  property.monthlyRent || 0
                ).toLocaleString(
                  'en-IN'
                )}

              </p>


              <div className="border-t border-gray-200 pt-5 mb-5">


                {/* SECURITY */}

                <div className="flex justify-between mb-4">

                  <span className="text-ink-muted">

                    Security Deposit

                  </span>


                  <span className="font-medium">

                    ₹
                    {Number(
                      property.securityDeposit || 0
                    ).toLocaleString(
                      'en-IN'
                    )}

                  </span>

                </div>


                {/* PROPERTY STATUS */}

                <div className="flex justify-between mb-4">

                  <span className="text-ink-muted">

                    Property Status

                  </span>


                  <span className="font-medium capitalize">

                    {property.status}

                  </span>

                </div>


                {/* RENTAL STATUS */}

                {rental && (

                  <div className="flex justify-between">

                    <span className="text-ink-muted">

                      Rental Request

                    </span>


                    <span className="font-medium capitalize">

                      {rental.status}

                    </span>

                  </div>

                )}

              </div>


              {/* =================================================
                  PENDING REQUEST
              ================================================== */}

              {!rentalLoading &&
                rental?.status === 'pending' && (

                  <div className="mb-5 p-4 rounded-xl bg-yellow-50 border border-yellow-200">

                    <div className="flex items-center gap-2 text-yellow-700 font-semibold mb-1">

                      <Calendar size={17} />

                      Request Pending

                    </div>


                    <p className="text-sm text-yellow-700">

                      Your rental request has been sent
                      to the landlord. Payment will be
                      available after approval.

                    </p>

                  </div>

                )}


              {/* =================================================
                  ACCEPTED RENTAL
              ================================================== */}

              {!rentalLoading &&
                rental?.status === 'active' &&
                payment?.paymentStatus !== 'paid' && (

                  <div className="mb-5 p-4 rounded-xl bg-green-50 border border-green-200">

                    <div className="flex items-center gap-2 text-green-700 font-semibold mb-1">

                      <CheckCircle size={17} />

                      Rental Accepted

                    </div>


                    <p className="text-sm text-green-700">

                      Landlord has accepted your request.
                      You can now complete the initial payment.

                    </p>

                  </div>

                )}


              {/* =================================================
                  PAYMENT SUCCESS
              ================================================== */}

              {payment?.paymentStatus === 'paid' && (

                <div className="mb-5 p-4 rounded-xl bg-green-50 border border-green-200">

                  <div className="flex items-center gap-2 text-green-700 font-semibold mb-2">

                    <CheckCircle size={18} />

                    Payment Successful

                  </div>


                  <p className="text-sm text-green-700 mb-2">

                    Initial rent and security deposit
                    payment completed.

                  </p>


                  <p className="text-xs text-green-600 mb-1">

                    Transaction:
                    {' '}
                    {payment.transactionId}

                  </p>


                  {/* INVOICE */}

                  {payment.invoiceNumber && (

                    <div className="mt-3 pt-3 border-t border-green-200">

                      <div className="flex items-center gap-2 text-green-700 text-sm font-medium">

                        <FileText size={16} />

                        Invoice:
                        {' '}
                        {payment.invoiceNumber}

                      </div>


                      {invoiceEmailSent && (

                        <div className="flex items-center gap-2 text-xs text-green-600 mt-2">

                          <Mail size={14} />

                          Invoice sent to your registered email.

                        </div>

                      )}


                      {/* DOWNLOAD */}

                      <button
                        type="button"
                        onClick={
                          handleDownloadInvoice
                        }
                        disabled={
                          paymentLoading
                        }
                        className="mt-3 w-full py-2.5 rounded-lg border border-green-300 text-green-700 hover:bg-green-100 disabled:opacity-50 flex items-center justify-center gap-2 text-sm"
                      >

                        {paymentLoading ? (

                          <>

                            <Loader2
                              size={16}
                              className="animate-spin"
                            />

                            Preparing Invoice...

                          </>

                        ) : (

                          <>

                            <Download size={16} />

                            Download Invoice

                          </>

                        )}

                      </button>

                    </div>

                  )}

                </div>

              )}


              {/* =================================================
                  INVOICE MESSAGE
              ================================================== */}

              {invoiceMessage && (

                <div className="mb-4 p-3 rounded-lg bg-blue-50 border border-blue-200">

                  <div className="flex items-start gap-2 text-blue-700 text-sm">

                    <Mail
                      size={16}
                      className="mt-0.5 shrink-0"
                    />

                    <span>
                      {invoiceMessage}
                    </span>

                  </div>

                </div>

              )}


              {/* =================================================
                  RENTAL DATES
              ================================================== */}

              {property.status === 'available' &&
                !rentalLoading &&
                (!rental || rental.status === 'cancelled' || rental.status === 'rejected') && (

                  <div className="border-t border-gray-200 pt-5 mb-5">

                    <h3 className="text-sm font-semibold text-ink mb-4">

                      Rental Period

                    </h3>


                    {/* START */}

                    <div className="mb-4">

                      <label
                        htmlFor="startDate"
                        className="flex items-center gap-2 text-sm text-ink-muted mb-2"
                      >

                        <Calendar size={15} />

                        Start Date

                      </label>


                      <input
                        id="startDate"
                        type="date"
                        value={startDate}
                        min={
                          property.availableFrom && new Date(property.availableFrom) > new Date()
                            ? new Date(property.availableFrom).toISOString().split('T')[0]
                            : today
                        }
                        onChange={(e) =>
                          setStartDate(
                            e.target.value
                          )
                        }
                        className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm text-ink outline-none focus:border-lease-600 focus:ring-1 focus:ring-lease-600"
                      />

                    </div>


                    {/* END */}

                    <div>

                      <label
                        htmlFor="endDate"
                        className="flex items-center gap-2 text-sm text-ink-muted mb-2"
                      >

                        <Calendar size={15} />

                        End Date

                      </label>


                      <input
                        id="endDate"
                        type="date"
                        value={endDate}
                        min={
                          startDate ||
                          today
                        }
                        onChange={(e) =>
                          setEndDate(
                            e.target.value
                          )
                        }
                        className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm text-ink outline-none focus:border-lease-600 focus:ring-1 focus:ring-lease-600"
                      />

                    </div>

                  </div>

                )}


              {/* ACKNOWLEDGE CONDITIONS CHECKBOX */}
              {property.status === 'available' && !rentalLoading && property.conditions && property.conditions.trim() !== '' && (!rental || rental.status === 'cancelled' || rental.status === 'rejected') && (
                <div className="mb-5 flex items-start gap-3">
                  <input
                    type="checkbox"
                    id="acknowledge"
                    checked={acknowledgedConditions}
                    onChange={(e) => setAcknowledgedConditions(e.target.checked)}
                    className="mt-1 h-4 w-4 rounded border-gray-300 text-lease-600 focus:ring-lease-600 cursor-pointer"
                  />
                  <label htmlFor="acknowledge" className="text-sm text-ink-muted cursor-pointer leading-tight">
                    I have read and agree to the property conditions and house rules.
                  </label>
                </div>
              )}


              {/* BOOKING MESSAGE */}

              {bookingMessage && (

                <div className="mb-4 p-3 rounded-lg bg-gray-100 text-sm text-ink">

                  {bookingMessage}

                </div>

              )}


              {/* PAYMENT MESSAGE */}

              {paymentMessage &&
                !showPaymentModal && (

                  <div className="mb-4 p-3 rounded-lg bg-gray-100 text-sm text-ink">

                    {paymentMessage}

                  </div>

                )}


              {/* =================================================
                  MAIN ACTION BUTTON
              ================================================== */}

              {rentalLoading ? (

                <button
                  disabled
                  className="w-full py-3 rounded-xl bg-gray-400 text-white flex items-center justify-center gap-2"
                >

                  <Loader2
                    size={18}
                    className="animate-spin"
                  />

                  Checking rental status...

                </button>

              ) : rental?.status === 'pending' ? (

                <button
                  disabled
                  className="w-full py-3 rounded-xl bg-yellow-500 text-white disabled:opacity-80"
                >

                  Request Pending

                </button>

              ) : rental?.status === 'accepted' ? (

                <button
                  disabled
                  className="w-full py-3 rounded-xl bg-blue-500 text-white disabled:opacity-80"
                >

                  Waiting for Agreement

                </button>

              ) : rental?.status === 'agreement_pending' ? (

                <button
                  onClick={() => navigate('/agreements')}
                  className="w-full py-3 rounded-xl bg-blue-600 text-white flex items-center justify-center gap-2"
                >
                  <FileText size={18} />
                  View Agreement
                </button>

              ) : (rental?.status === 'agreement_accepted' || rental?.status === 'payment_pending') && payment?.paymentStatus !== 'paid' ? (

                <button
                  onClick={
                    handleStartPayment
                  }
                  disabled={
                    paymentLoading
                  }
                  className="w-full py-3 rounded-xl bg-ink text-white disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >

                  {paymentLoading ? (

                    <>
                      <Loader2 size={18} className="animate-spin" />
                      Preparing Payment...
                    </>

                  ) : (

                    <>
                      <CreditCard size={18} />
                      Pay Now ₹{initialPayment.toLocaleString('en-IN')}
                    </>

                  )}

                </button>

              ) : (rental?.status === 'payment_success' || ((rental?.status === 'agreement_accepted' || rental?.status === 'payment_pending') && payment?.paymentStatus === 'paid')) ? (

                <div className="flex flex-col gap-3">
                  <button
                    onClick={async () => {
                      try {
                        setBooking(true);
                        await api.patch(`/rentals/${rental._id}/confirm`);
                        window.location.reload();
                      } catch (err) {
                        alert(err.response?.data?.message || 'Failed to confirm booking');
                        window.location.reload(); // Reload to reflect status change
                      } finally {
                        setBooking(false);
                      }
                    }}
                    disabled={booking}
                    className="w-full py-3 rounded-xl bg-green-600 text-white flex items-center justify-center gap-2"
                  >
                    {booking ? <Loader2 size={18} className="animate-spin" /> : <CheckCircle size={18} />}
                    Confirm Booking
                  </button>
                  {payment?.invoiceNumber && (
                    <button
                      onClick={handleDownloadInvoice}
                      disabled={paymentLoading}
                      className="w-full py-3 rounded-xl border border-gray-300 text-ink bg-white hover:bg-gray-50 flex items-center justify-center gap-2"
                    >
                      {paymentLoading ? <Loader2 size={18} className="animate-spin" /> : <FileText size={18} />}
                      Download Invoice
                    </button>
                  )}
                </div>

              ) : rental?.status === 'confirmed' || rental?.status === 'active' ? (

                <div className="flex flex-col gap-3">
                  <button
                    disabled
                    className="w-full py-3 rounded-xl bg-green-600 text-white flex items-center justify-center gap-2"
                  >
                    <CheckCircle size={18} />
                    Booking Confirmed
                  </button>
                  {payment?.invoiceNumber && (
                    <button
                      onClick={handleDownloadInvoice}
                      disabled={paymentLoading}
                      className="w-full py-3 rounded-xl border border-gray-300 text-ink bg-white hover:bg-gray-50 flex items-center justify-center gap-2"
                    >
                      {paymentLoading ? <Loader2 size={18} className="animate-spin" /> : <FileText size={18} />}
                      Download Invoice
                    </button>
                  )}
                </div>

              ) : (

                <button
                  onClick={
                    handleBookProperty
                  }
                  disabled={booking}
                  className="w-full py-3 rounded-xl bg-ink text-white disabled:opacity-50 disabled:cursor-not-allowed"
                >

                  {booking
                    ? 'Sending Request...'
                    : (rental?.status === 'rejected' || rental?.status === 'cancelled') ? 'Request Again' : 'Request Property'}

                </button>

              )}


              <p className="text-xs text-ink-muted text-center mt-4">

                {(rental?.status === 'confirmed' || rental?.status === 'active')
                  ? 'Your booking is confirmed.'
                  : (rental?.status === 'payment_success')
                    ? 'Payment successful. Please confirm your booking.'
                    : (rental?.status === 'agreement_accepted' || rental?.status === 'payment_pending')
                      ? 'Payment is required to complete your booking.'
                      : (rental?.status === 'agreement_pending')
                        ? 'Please review and accept the official agreement from the landlord before paying.'
                        : (rental?.status === 'accepted')
                          ? 'Landlord accepted your request. Waiting for agreement upload.'
                          : (rental?.status === 'pending')
                            ? 'Your request has been sent to the landlord for approval.'
                            : 'Select dates and request the property.'}

              </p>


            </div>

          </div>

        </div>

      </div>


      {/* ========================================================
          MOCK RAZORPAY MODAL
      ========================================================= */}

      {showPaymentModal && (

        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center px-4">

          <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden">


            {/* HEADER */}

            <div className="bg-ink text-white px-6 py-5">

              <div className="flex items-center justify-between">

                <div>

                  <p className="text-xs uppercase tracking-wider text-gray-300">

                    SmartLease AI

                  </p>


                  <h2 className="text-xl font-semibold mt-1">

                    Mock Razorpay Checkout

                  </h2>

                </div>


                <button
                  onClick={
                    closePaymentModal
                  }
                  disabled={
                    paymentLoading
                  }
                  className="text-gray-300 hover:text-white text-xl"
                >

                  ×

                </button>

              </div>

            </div>


            {/* BODY */}

            <div className="p-6">


              {/* AMOUNT */}

              <div className="bg-gray-50 rounded-xl p-4 mb-5">

                <p className="text-sm text-gray-500">

                  Amount to Pay

                </p>


                <p className="text-3xl font-semibold text-ink mt-1">

                  ₹
                  {Number(
                    payment?.amount ||
                    initialPayment
                  ).toLocaleString(
                    'en-IN'
                  )}

                </p>


                <div className="border-t border-gray-200 mt-4 pt-3 text-sm">

                  <div className="flex justify-between mb-2">

                    <span className="text-gray-500">

                      First Month Rent

                    </span>


                    <span>

                      ₹
                      {monthlyRent.toLocaleString(
                        'en-IN'
                      )}

                    </span>

                  </div>


                  <div className="flex justify-between">

                    <span className="text-gray-500">

                      Security Deposit

                    </span>


                    <span>

                      ₹
                      {securityDeposit.toLocaleString(
                        'en-IN'
                      )}

                    </span>

                  </div>

                </div>

              </div>


              {/* DEMO NOTICE */}

              <div className="mb-5 p-3 rounded-lg bg-blue-50 border border-blue-200">

                <p className="text-xs text-blue-700">

                  <strong>Demo Payment:</strong>{' '}

                  This is a college-project mock
                  Razorpay checkout. No real money,
                  card, UPI or bank transaction is used.

                </p>

              </div>


              {/* PAYMENT METHOD */}

              <p className="text-sm font-semibold text-ink mb-3">

                Select Payment Method

              </p>


              <div className="grid grid-cols-3 gap-2 mb-5">


                {/* CARD */}

                <button
                  type="button"
                  onClick={() =>
                    setPaymentMethod(
                      'mock_card'
                    )
                  }
                  className={`p-3 rounded-lg border text-sm ${paymentMethod === 'mock_card'
                      ? 'border-ink bg-gray-100'
                      : 'border-gray-200'
                    }`}
                >

                  Card

                </button>


                {/* UPI */}

                <button
                  type="button"
                  onClick={() =>
                    setPaymentMethod(
                      'mock_upi'
                    )
                  }
                  className={`p-3 rounded-lg border text-sm ${paymentMethod === 'mock_upi'
                      ? 'border-ink bg-gray-100'
                      : 'border-gray-200'
                    }`}
                >

                  UPI

                </button>


                {/* NET BANKING */}

                <button
                  type="button"
                  onClick={() =>
                    setPaymentMethod(
                      'mock_netbanking'
                    )
                  }
                  className={`p-3 rounded-lg border text-sm ${paymentMethod === 'mock_netbanking'
                      ? 'border-ink bg-gray-100'
                      : 'border-gray-200'
                    }`}
                >

                  Net Banking

                </button>

              </div>


              {/* SUCCESS */}

              {paymentResult === 'success' && (

                <div className="mb-4 p-4 rounded-xl bg-green-50 border border-green-200">

                  <div className="flex items-center gap-2 text-green-700 font-semibold">

                    <CheckCircle
                      size={19}
                    />

                    Payment Successful

                  </div>


                  <p className="text-xs text-green-700 mt-2">

                    Transaction ID:
                    {' '}
                    {payment?.transactionId}

                  </p>


                  {/* INVOICE SUCCESS */}

                  {payment?.invoiceNumber && (

                    <div className="mt-3 pt-3 border-t border-green-200">

                      <div className="flex items-center gap-2 text-green-700 text-sm font-medium">

                        <FileText size={16} />

                        Invoice Generated

                      </div>


                      <p className="text-xs text-green-700 mt-1">

                        {payment.invoiceNumber}

                      </p>


                      {invoiceEmailSent && (

                        <div className="flex items-center gap-2 text-xs text-green-600 mt-2">

                          <Mail size={14} />

                          Invoice sent to your email.

                        </div>

                      )}

                    </div>

                  )}

                </div>

              )}


              {/* FAILURE */}

              {paymentResult === 'failed' && (

                <div className="mb-4 p-4 rounded-xl bg-red-50 border border-red-200">

                  <div className="flex items-center gap-2 text-red-700 font-semibold">

                    <XCircle
                      size={19}
                    />

                    Payment Failed

                  </div>

                </div>

              )}


              {/* PAYMENT MESSAGE */}

              {paymentMessage && (

                <div className="mb-4 text-sm text-gray-700">

                  {paymentMessage}

                </div>

              )}


              {/* PAYMENT BUTTONS */}

              {paymentResult !== 'success' && (

                <div className="space-y-2">


                  {/* SUCCESS PAYMENT */}

                  <button
                    type="button"
                    onClick={() =>
                      handleMockPayment(
                        'success'
                      )
                    }
                    disabled={
                      paymentLoading
                    }
                    className="w-full py-3 rounded-xl bg-ink text-white disabled:opacity-50 flex items-center justify-center gap-2"
                  >

                    {paymentLoading ? (

                      <>

                        <Loader2
                          size={18}
                          className="animate-spin"
                        />

                        Processing...

                      </>

                    ) : (

                      <>

                        <CreditCard
                          size={18}
                        />

                        Pay ₹
                        {Number(
                          payment?.amount ||
                          initialPayment
                        ).toLocaleString(
                          'en-IN'
                        )}

                      </>

                    )}

                  </button>


                  {/* FAILED PAYMENT */}

                  <button
                    type="button"
                    onClick={() =>
                      handleMockPayment(
                        'failed'
                      )
                    }
                    disabled={
                      paymentLoading
                    }
                    className="w-full py-2.5 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 disabled:opacity-50"
                  >

                    Test Failed Payment

                  </button>

                </div>

              )}


              {/* DEMO TRANSACTION */}

              <p className="text-[11px] text-center text-gray-400 mt-5">

                Demo transaction • No real payment gateway

              </p>

            </div>

          </div>

        </div>

      )}

    </div>

  );

};


export default PropertyDetails;