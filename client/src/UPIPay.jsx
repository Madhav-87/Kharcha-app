import { useEffect, useState } from 'react'
import {
	ArrowLeft,
	ArrowRight,
	Bus,
	Camera,
	CheckCircle2,
	CircleAlert,
	Copy,
	Film,
	Home,
	LoaderCircle,
	Phone,
	QrCode,
	ShieldCheck,
	ShoppingBag,
	Smartphone,
	Utensils,
	Wallet,
} from 'lucide-react'
import Sidebar from './Sidebar'
import { apiRequest } from './api'
import './UPIPay.css'

const CATEGORY_ICONS = { Utensils, Bus, ShoppingBag, Smartphone, Home, Film }
const UPI_ID_PATTERN = /^[A-Za-z0-9._-]{2,64}@[A-Za-z]{2,32}$/

const paymentSteps = ['Category', 'Amount', 'Receiver', 'Review']

function newIdempotencyKey() {
	return globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

function iconForCategory(category) {
	const categoryName = String(category?.name || '').toLowerCase()
	const iconName = category?.effective_icon || category?.icon
	if (CATEGORY_ICONS[iconName]) return CATEGORY_ICONS[iconName]
	if (categoryName.includes('food')) return Utensils
	if (categoryName.includes('transport')) return Bus
	if (categoryName.includes('shop')) return ShoppingBag
	if (categoryName.includes('bill') || categoryName.includes('recharge')) return Smartphone
	if (categoryName.includes('rent') || categoryName.includes('home')) return Home
	if (categoryName.includes('entertainment')) return Film
	return Wallet
}

function readUpiQr(payload) {
	if (payload.length > 2048) {
		throw new Error('This QR code contains too much data to use as a payment.')
	}

	const decodedValue = payload.trim()
	let qrUrl

	try {
		qrUrl = new URL(decodedValue)
	} catch {
		if (/^[\w.-]{2,256}@[\w.-]{2,64}$/.test(decodedValue)) {
			return { upiId: decodedValue, name: '', amount: '', note: '', payload: decodedValue }
		}

		throw new Error('QR detected, but it does not contain a readable UPI payment address. Try a UPI payment QR.')
	}

	const isUpiPaymentLink = qrUrl.protocol === 'upi:' && qrUrl.hostname.toLowerCase() === 'pay'
	const isSecureLinkWithPayee = qrUrl.protocol === 'https:' && qrUrl.searchParams.has('pa')

	if (!isUpiPaymentLink && !isSecureLinkWithPayee) {
		throw new Error('QR detected, but it is not a supported UPI payment code. Keep scanning or use a UPI payment QR.')
	}

	const upiId = qrUrl.searchParams.get('pa')?.trim() || ''
	const name = qrUrl.searchParams.get('pn')?.trim() || ''
	const amount = qrUrl.searchParams.get('am')?.trim() || ''
	const currency = qrUrl.searchParams.get('cu')?.trim().toUpperCase() || 'INR'
	const note = qrUrl.searchParams.get('tn')?.trim() || ''

	if (!/^[\w.-]{2,256}@[\w.-]{2,64}$/.test(upiId)) {
		throw new Error('The UPI ID in this QR code is missing or invalid.')
	}

	if (currency !== 'INR') {
		throw new Error('This page supports payment QR codes in Indian rupees only.')
	}

	if (amount && (!/^\d+(\.\d{1,2})?$/.test(amount) || Number(amount) < 0)) {
		throw new Error('The amount in this QR code is invalid.')
	}

	return { upiId, name, amount: Number(amount) > 0 ? amount : '', note, payload: decodedValue }
}

function UPIPay() {
	const [availableCategories, setAvailableCategories] = useState([])
	const [upiApps, setUpiApps] = useState([])
	const [savedPayees, setSavedPayees] = useState([])
	const [savedPayeesError, setSavedPayeesError] = useState('')
	const [selectedPayeePublicId, setSelectedPayeePublicId] = useState('')
	const [selectedUpiApp, setSelectedUpiApp] = useState('')
	const [isLoadingOptions, setIsLoadingOptions] = useState(true)
	const [paymentIntent, setPaymentIntent] = useState(null)
	const [paymentStatus, setPaymentStatus] = useState(null)
	const [idempotencyKey, setIdempotencyKey] = useState('')
	const [isSubmittingPayment, setIsSubmittingPayment] = useState(false)
	const [step, setStep] = useState('category')
	const [category, setCategory] = useState(null)
	const [amount, setAmount] = useState('')
	const [amountFromQr, setAmountFromQr] = useState(false)
	const [receiverUpiId, setReceiverUpiId] = useState('')
	const [receiverName, setReceiverName] = useState('')
	const [qrPayload, setQrPayload] = useState('')
	const [qrNote, setQrNote] = useState('')
	const [cameraOpen, setCameraOpen] = useState(false)
	const [cameraStarting, setCameraStarting] = useState(false)
	const [cameraError, setCameraError] = useState('')
	const [scanError, setScanError] = useState('')
	const [error, setError] = useState('')
	const [copyMessage, setCopyMessage] = useState('')
	const [optionsError, setOptionsError] = useState('')
	const [optionsReloadKey, setOptionsReloadKey] = useState(0)

	useEffect(() => {
		const controller = new AbortController()
		Promise.allSettled([
			apiRequest('/categories/?include_hidden=false', { signal: controller.signal }),
			apiRequest('/payments/upi-apps/', { signal: controller.signal }),
			apiRequest('/payees/', { signal: controller.signal }),
		])
			.then(([categoryResult, appResult, payeeResult]) => {
				if (categoryResult.status === 'fulfilled') {
					setAvailableCategories(Array.isArray(categoryResult.value?.data) ? categoryResult.value.data : [])
				} else if (categoryResult.reason?.name !== 'AbortError') {
					setOptionsError(categoryResult.reason?.message || "Couldn't load categories.")
				}
				if (appResult.status === 'fulfilled') {
					setUpiApps(Array.isArray(appResult.value?.data) ? appResult.value.data : [])
				} else if (appResult.reason?.name !== 'AbortError') {
					setOptionsError(appResult.reason?.message || "Couldn't load UPI app options.")
				}
				if (payeeResult.status === 'fulfilled' && Array.isArray(payeeResult.value?.data)) {
					setSavedPayees(payeeResult.value.data)
				} else if (payeeResult.status === 'rejected' && payeeResult.reason?.name !== 'AbortError') {
					setSavedPayeesError(payeeResult.reason?.message || "Couldn't load saved payees.")
				}
			})
			.finally(() => {
				if (!controller.signal.aborted) setIsLoadingOptions(false)
			})
		return () => controller.abort()
	}, [optionsReloadKey])

	const paymentLink = paymentIntent?.upi_uri || ''

	// Start the device camera only while the scanner panel is open.
	useEffect(() => {
		if (!cameraOpen) {
			return undefined
		}

		let scanner
		let isDisposed = false
		let isScanning = false
		let didCaptureQr = false

		const stopScanner = async () => {
			if (!scanner || !isScanning) return

			isScanning = false
			try {
				await scanner.stop()
				await scanner.clear()
			} catch {
				// The camera may already have stopped after a scan or browser error.
			}
		}

		const startScanner = async () => {
			if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
				setCameraStarting(false)
				setCameraError('Camera access requires HTTPS or localhost in a supported browser.')
				return
			}

			try {
				const { Html5Qrcode, Html5QrcodeSupportedFormats } = await import('html5-qrcode')
				const cameras = await Html5Qrcode.getCameras()

				if (isDisposed) return
				if (cameras.length === 0) {
					setCameraStarting(false)
					setCameraError('No camera was found on this device.')
					return
				}

				const rearCamera = cameras.find(({ label }) => /back|rear|environment/i.test(label))
				const cameraSelector = rearCamera?.id || cameras[0].id
				scanner = new Html5Qrcode('upi-camera-reader', {
					formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
					verbose: false,
				})

				await scanner.start(
					cameraSelector,
					{
						fps: 18,
					},
					(decodedText) => {
						try {
							const details = readUpiQr(decodedText)
							if (isDisposed || didCaptureQr) return
							didCaptureQr = true

							setReceiverUpiId(details.upiId)
							setReceiverName(details.name)
							setSelectedPayeePublicId('')
							setQrPayload(details.payload)
							setQrNote(details.note)
							setAmountFromQr(Boolean(details.amount))
							if (details.amount) setAmount(details.amount)
							setCameraOpen(false)
							setScanError('')
							setPaymentIntent(null)
							setIdempotencyKey('')
							setStep(details.amount || amount ? 'review' : 'amount')
							void stopScanner()
						} catch (scanProblem) {
							if (!isDisposed) setScanError(scanProblem.message)
						}
					},
					() => {},
				)

				isScanning = true
				setCameraStarting(false)
				if (isDisposed) void stopScanner()
			} catch (cameraProblem) {
				if (isDisposed) return
				setCameraStarting(false)

				if (cameraProblem.name === 'NotAllowedError' || cameraProblem.name === 'PermissionDeniedError') {
					setCameraError('Camera permission was denied. Allow camera access in your browser settings and try again.')
				} else if (cameraProblem.name === 'NotFoundError' || cameraProblem.name === 'DevicesNotFoundError') {
					setCameraError('No camera was found on this device.')
				} else if (cameraProblem.name === 'NotReadableError' || cameraProblem.name === 'TrackStartError') {
					setCameraError('The camera is already being used by another app. Close it and try again.')
				} else if (cameraProblem.name === 'OverconstrainedError') {
					setCameraError('This camera cannot use the requested rear-camera setting. Try another camera or browser.')
				} else {
					const detail = cameraProblem.message || cameraProblem.name || 'Unknown camera error'
					setCameraError(`The camera could not be started: ${detail}`)
				}
			}
		}

		void startScanner()

		return () => {
			isDisposed = true
			void stopScanner()
		}
	}, [amount, cameraOpen])

	const chooseCategory = (selectedCategory) => {
		setCategory(selectedCategory)
		setPaymentIntent(null)
		setIdempotencyKey('')
		setStep('amount')
		setError('')
	}

	const continueToReceiver = (event) => {
		event.preventDefault()
		const amountText = amount.trim()
		const amountPaise = Math.round(Number(amountText) * 100)
		if (!/^\d+(?:\.\d{1,2})?$/.test(amountText) || !Number.isSafeInteger(amountPaise) || amountPaise <= 0 || amountPaise > 10_000_000) {
			setError('Enter an amount from ₹0.01 to ₹100,000 with no more than two decimal places.')
			return
		}

		setError('')
		setStep(receiverUpiId ? 'review' : 'receiver')
	}

	const continueToReview = (event) => {
		event.preventDefault()
		const cleanUpiId = receiverUpiId.trim()
		if (!UPI_ID_PATTERN.test(cleanUpiId)) {
			setError('Enter a valid UPI ID or scan a payment QR.')
			return
		}
		if (!receiverName.trim()) {
			setError('Enter the receiver name shown by your UPI app.')
			return
		}

		setError('')
		setStep('review')
	}

	const openCamera = () => {
		setCameraStarting(true)
		setCameraError('')
		setScanError('')
		setCameraOpen(true)
	}

	const stopCamera = () => {
		setCameraOpen(false)
		setCameraStarting(false)
		setCameraError('')
	}

	const copyPaymentLink = async () => {
		try {
			await navigator.clipboard.writeText(paymentLink)
			setCopyMessage('Payment link copied.')
		} catch {
			setCopyMessage('Copy was blocked by the browser. Use the Open UPI app button instead.')
		}
	}

	const initiatePayment = async () => {
		if (paymentIntent || isSubmittingPayment || !category) return
		const amountPaise = Math.round(Number(amount) * 100)
		const key = idempotencyKey || newIdempotencyKey()
		setIdempotencyKey(key)
		setIsSubmittingPayment(true)
		setError('')
		try {
			const response = await apiRequest('/payments/initiate/', {
				method: 'POST',
				headers: { 'Idempotency-Key': key },
				body: JSON.stringify({
					amount_paise: amountPaise,
					category_public_id: category.public_id,
					...(selectedPayeePublicId
						? { payee_public_id: selectedPayeePublicId }
						: { payee_name: receiverName.trim(), payee_upi_id: receiverUpiId.trim() }),
					note: qrNote.trim() || undefined,
					...(selectedUpiApp ? { upi_app_code: selectedUpiApp } : {}),
				}),
			})
			const intent = { payment: response?.data?.payment, upi_uri: response?.data?.upi_uri }
			if (!intent.payment?.public_id || !intent.upi_uri) throw new Error('The server did not return a complete payment intent.')
			setPaymentIntent(intent)
			setPaymentStatus(intent.payment)
		} catch (submitError) {
			setError(submitError.message || "Couldn't prepare the payment.")
		} finally {
			setIsSubmittingPayment(false)
		}
	}

	const markPaymentRedirected = () => {
		if (!paymentIntent?.payment?.public_id) return
		setStep('handoff')
		apiRequest(`/payments/${paymentIntent.payment.public_id}/redirected/`, { method: 'POST', keepalive: true })
			.then((response) => setPaymentStatus(response?.data || paymentStatus))
			.catch((requestError) => setError(requestError.message || "Couldn't record the UPI handoff."))
	}

	const reportOutcome = async (outcome) => {
		if (!paymentIntent?.payment?.public_id || isSubmittingPayment) return
		setIsSubmittingPayment(true)
		setError('')
		try {
			const response = await apiRequest(`/payments/${paymentIntent.payment.public_id}/report/`, {
				method: 'POST',
				body: JSON.stringify({ outcome }),
			})
			setPaymentStatus(response?.data || null)
			setStep(outcome === 'completed' ? 'reported' : 'cancelled')
		} catch (reportError) {
			setError(reportError.message || "Couldn't record your payment report.")
		} finally {
			setIsSubmittingPayment(false)
		}
	}

	const refreshPaymentStatus = async () => {
		if (!paymentIntent?.payment?.public_id) return
		setIsSubmittingPayment(true)
		setError('')
		try {
			const response = await apiRequest(`/payments/${paymentIntent.payment.public_id}/`)
			setPaymentStatus(response?.data || null)
		} catch (statusError) {
			setError(statusError.message || "Couldn't refresh payment status.")
		} finally {
			setIsSubmittingPayment(false)
		}
	}

	const resetPayment = () => {
		setCameraOpen(false)
		setCameraStarting(false)
		setStep('category')
		setPaymentIntent(null)
		setCategory(null)
		setAmount('')
		setAmountFromQr(false)
		setReceiverUpiId('')
		setReceiverName('')
			setSelectedPayeePublicId('')
		setQrPayload('')
		setQrNote('')
		setCameraError('')
		setScanError('')
		setError('')
		setCopyMessage('')
		setPaymentIntent(null)
		setPaymentStatus(null)
		setIdempotencyKey('')
		setSelectedUpiApp('')
	}

	const stepIndex = paymentSteps.findIndex((item) => item.toLowerCase() === step)

	return (
		<div className="app-container upi-app-container">
			<Sidebar activePage="pay" />

			<main className="main-content">
				<div className="dashboard-max-width">
					<section className="upi-page">
						<header className="upi-header">
							<div>
								<p className="upi-eyebrow">Simple and secure</p>
								<h1 className="upi-title">UPI Pay</h1>
							</div>
							{step !== 'category' && step !== 'success' && (
								<button className="upi-reset-button" type="button" onClick={resetPayment}>
									Start over
								</button>
							)}
						</header>

						<div className="upi-demo-notice" role="note">
							<ShieldCheck size={18} />
							<p>A prepared payment remains pending until a trusted provider confirms the result.</p>
						</div>
						{optionsError && <div className="upi-error" role="alert"><span>{optionsError}</span><button type="button" onClick={() => { setOptionsError(''); setIsLoadingOptions(true); setOptionsReloadKey((current) => current + 1) }}>Try again</button></div>}

						{stepIndex >= 0 && (
							<ol className="upi-step-list" aria-label="Payment steps">
								{paymentSteps.map((label, index) => (
									<li key={label} className={index <= stepIndex ? 'current' : ''}>
										<span>{index + 1}</span>
										{label}
									</li>
								))}
							</ol>
						)}

						<div className="upi-panel">
							{step === 'category' && (
								<div className="upi-step-content">
									<div className="upi-step-heading">
										<div className="upi-heading-icon"><Wallet size={22} /></div>
										<div>
											<h2>Choose a category</h2>
											<p>What is this payment for?</p>
										</div>
									</div>

									{isLoadingOptions ? <p role="status">Loading payment categories…</p> : availableCategories.length === 0 ? <p role="status">No available categories. Add or restore a category before starting a payment.</p> : <div className="upi-category-grid">
										{availableCategories.map((item) => {
										const Icon = iconForCategory(item)
										const color = item.effective_color || item.color || '#4338ca'

											return (
												<button
													className="upi-category-button"
												key={item.public_id}
													type="button"
												onClick={() => chooseCategory({ ...item, icon: Icon, color, background: `${color}22` })}
												>
													<span style={{ backgroundColor: `${color}22`, color }}>
														<Icon size={21} />
													</span>
													{item.name}
												</button>
											)
										})}
									</div>}
								</div>
							)}

							{step === 'amount' && (
								<form className="upi-step-content" onSubmit={continueToReceiver}>
									<div className="upi-step-heading">
										<div className="upi-heading-icon" style={{ backgroundColor: category.background, color: category.color }}>
											<category.icon size={22} />
										</div>
										<div>
											<h2>Enter amount</h2>
											<p>Category: {category.name}</p>
										</div>
									</div>

									<label className="upi-label" htmlFor="paymentAmount">Amount in rupees</label>
									<div className="upi-amount-input">
										<span>₹</span>
										<input
											autoFocus
											id="paymentAmount"
											type="number"
											min="0.01"
											step="0.01"
											value={amount}
											onChange={(event) => {
											setAmount(event.target.value)
											setPaymentIntent(null)
											setIdempotencyKey('')
										}}
											placeholder="0"
											readOnly={amountFromQr}
											required
										/>
									</div>
									{amountFromQr && <p className="upi-camera-help">This amount came from the scanned QR code.</p>}

									{error && <p className="upi-error" role="alert">{error}</p>}
									<div className="upi-actions">
										<button className="upi-secondary-button" type="button" onClick={() => setStep('category')}>
											<ArrowLeft size={17} /> Back
										</button>
										<button className="upi-primary-button" type="submit">
											Continue <ArrowRight size={17} />
										</button>
									</div>
								</form>
							)}

							{step === 'receiver' && (
								<div className="upi-step-content">
									<div className="upi-step-heading">
										<div className="upi-heading-icon"><Phone size={22} /></div>
										<div>
											<h2>Choose a receiver</h2>
											<p>Scan a payment QR or enter the receiver's UPI details.</p>
										</div>
									</div>

									<button className="upi-qr-option" type="button" onClick={openCamera}>
										<Camera size={24} />
										<span><strong>Scan payment QR</strong><small>The camera reads the code automatically</small></span>
										<ArrowRight size={18} />
									</button>

									{cameraOpen && (
										<div className="upi-camera-section">
											<div className="upi-camera-frame">
												<div id="upi-camera-reader" className="upi-camera-reader" />
												<div className="upi-scan-guide" aria-hidden="true" />
												{cameraStarting && (
													<div className="upi-camera-loading" role="status">
														<LoaderCircle size={18} />
														Starting camera...
													</div>
												)}
											</div>
											<p className="upi-camera-help">Hold a UPI payment QR code inside the camera frame.</p>
											{scanError && <p className="upi-error" role="alert">{scanError}</p>}
											{cameraError && <p className="upi-error" role="alert">{cameraError}</p>}
											<button className="upi-secondary-button" type="button" onClick={stopCamera}>Close camera</button>
										</div>
									)}

									{cameraError && !cameraOpen && <p className="upi-error" role="alert">{cameraError}</p>}

									<div className="upi-or-divider"><span>or enter UPI details</span></div>

									<form onSubmit={continueToReview}>
						{savedPayees.length > 0 && <label className="upi-label" htmlFor="savedPayee">Saved payee
							<select className="upi-text-input" id="savedPayee" value={selectedPayeePublicId} onChange={(event) => {
								const payee = savedPayees.find((item) => item.public_id === event.target.value)
								setSelectedPayeePublicId(payee?.public_id || '')
								if (payee) { setReceiverName(payee.name); setReceiverUpiId(payee.upi_id) }
								setQrPayload(''); setQrNote(''); setAmountFromQr(false); setPaymentIntent(null); setIdempotencyKey('')
							}}>
								<option value="">Choose saved payee or enter details</option>
								{savedPayees.map((payee) => <option key={payee.public_id} value={payee.public_id}>{payee.name} · {payee.upi_id}</option>)}
							</select>
							{savedPayeesError && <small>{savedPayeesError} You can still enter receiver details manually. <button type="button" onClick={() => { setSavedPayeesError(''); setOptionsReloadKey((current) => current + 1) }}>Retry</button></small>}
						</label>}
										<label className="upi-label" htmlFor="receiverUpiId">Receiver UPI ID</label>
										<input
											className="upi-text-input"
											id="receiverUpiId"
											type="text"
											autoComplete="off"
											value={receiverUpiId}
											onChange={(event) => {
												setReceiverUpiId(event.target.value)
								setSelectedPayeePublicId('')
												setQrPayload('')
												setQrNote('')
												setAmountFromQr(false)
												setPaymentIntent(null)
												setIdempotencyKey('')
											}}
											placeholder="name@bank"
											maxLength={100}
										/>
										<label className="upi-label" htmlFor="receiverName">Receiver name</label>
										<input
											className="upi-text-input"
											id="receiverName"
											type="text"
											value={receiverName}
											onChange={(event) => {
												setReceiverName(event.target.value)
								setSelectedPayeePublicId('')
												setPaymentIntent(null)
												setIdempotencyKey('')
											}}
											maxLength={120}
											placeholder="Name shown in the payment app"
										/>
										<p className="upi-camera-help">Verify the UPI ID and receiver name against the details shown in your payment app.</p>
										{error && <p className="upi-error" role="alert">{error}</p>}
										<div className="upi-actions">
											<button className="upi-secondary-button" type="button" onClick={() => setStep('amount')}>
												<ArrowLeft size={17} /> Back
											</button>
											<button className="upi-primary-button" type="submit">
												Continue <ArrowRight size={17} />
											</button>
										</div>
									</form>
								</div>
							)}

							{step === 'review' && (
								<div className="upi-step-content">
									<div className="upi-step-heading">
										<div className="upi-heading-icon"><ShieldCheck size={22} /></div>
										<div>
											<h2>Review payment</h2>
											<p>Check these details before continuing.</p>
										</div>
									</div>

									<dl className="upi-review-list">
										<div><dt>Category</dt><dd>{category.name}</dd></div>
										<div><dt>Receiver</dt><dd>{receiverName || receiverUpiId}</dd></div>
										<div><dt>UPI ID</dt><dd>{receiverUpiId}</dd></div>
										<div className="upi-review-total"><dt>Amount</dt><dd>₹{Number(amount).toLocaleString('en-IN')}</dd></div>
									</dl>

									{qrPayload && (
										<div className="upi-qr-saved">
											<QrCode size={17} />
											<span>QR payment details are saved for this page session.</span>
										</div>
									)}
									{upiApps.length > 0 && <label className="upi-label" htmlFor="upiApp">Preferred UPI app (optional)
										<select className="upi-text-input" id="upiApp" value={selectedUpiApp} disabled={Boolean(paymentIntent)} onChange={(event) => {
											setSelectedUpiApp(event.target.value)
											setPaymentIntent(null)
											setIdempotencyKey('')
										}}>
											<option value="">Any UPI app</option>
											{upiApps.map((app) => <option key={app.code} value={app.code}>{app.display_name}</option>)}
										</select>
									</label>}
									<p className="upi-demo-caption">The backend prepares the payment intent. Opening a UPI app does not prove a transfer succeeded.</p>
									{error && <p className="upi-error" role="alert">{error}</p>}
									<div className="upi-actions">
										<button className="upi-secondary-button" type="button" onClick={() => setStep('receiver')} disabled={Boolean(paymentIntent)}>
											<ArrowLeft size={17} /> Back
										</button>
										{!paymentIntent ? (
											<button className="upi-primary-button" type="button" onClick={initiatePayment} disabled={isSubmittingPayment}>
												{isSubmittingPayment ? 'Preparing…' : 'Prepare payment'} <ArrowRight size={17} />
											</button>
										) : (
											<a className="upi-primary-button" href={paymentLink} onClick={markPaymentRedirected}>
												Open UPI app <ArrowRight size={17} />
											</a>
										)}
									</div>
									{paymentIntent && <p className="upi-camera-help">Reference {paymentIntent.payment.reference_code} · Status {paymentStatus?.status || paymentIntent.payment.status}</p>}
								</div>
							)}

							{step === 'handoff' && (
								<div className="upi-result" role="status" aria-live="polite">
									<div className="upi-heading-icon"><Phone size={24} /></div>
									<h2>Return from your payment app</h2>
									<p>Choose what happened after checking your payment app. Your selection is not bank-verified.</p>
									<div className="upi-result-summary">
										<span>{receiverName || receiverUpiId}</span>
										<strong>₹{Number(amount).toLocaleString('en-IN')}</strong>
									</div>
									<div className="upi-actions upi-return-actions">
										<button className="upi-secondary-button" type="button" disabled={isSubmittingPayment} onClick={() => reportOutcome('not_completed')}>
											Payment not completed
										</button>
										<button className="upi-primary-button" type="button" disabled={isSubmittingPayment} onClick={() => reportOutcome('completed')}>
											{isSubmittingPayment ? 'Saving…' : 'I completed payment'}
										</button>
									</div>
									<a className="upi-payment-link" href={paymentLink} onClick={markPaymentRedirected}>Open payment app again</a>
									<button className="upi-copy-button" type="button" onClick={copyPaymentLink}>
										<Copy size={15} /> Copy payment link
									</button>
									{copyMessage && <p className="upi-demo-caption" role="status">{copyMessage}</p>}
									{error && <p className="upi-error" role="alert">{error}</p>}
								</div>
							)}

							{step === 'reported' && (
								<div className="upi-result" role="status" aria-live="polite">
									<div className="upi-success-icon"><CheckCircle2 size={34} /></div>
										<h2>{paymentStatus?.status === 'successful' && paymentStatus?.confirmed_by === 'upi_callback' ? 'Payment verified' : 'Completion reported'}</h2>
										<p>{paymentStatus?.status === 'successful' && paymentStatus?.confirmed_by === 'upi_callback' ? 'A verified provider callback confirmed this payment.' : 'Your report is recorded as pending independent verification. It is not a confirmed payment.'}</p>
									<div className="upi-result-summary">
										<span>{receiverName || receiverUpiId} · {paymentStatus?.status || 'unknown'}</span>
										<strong>₹{Number(amount).toLocaleString('en-IN')}</strong>
									</div>
										<button className="upi-secondary-button" type="button" onClick={refreshPaymentStatus} disabled={isSubmittingPayment}>{isSubmittingPayment ? 'Checking…' : 'Refresh payment status'}</button>
										{error && <p className="upi-error" role="alert">{error}</p>}
										<button className="upi-primary-button" type="button" onClick={resetPayment}>Done</button>
								</div>
							)}

							{step === 'cancelled' && (
								<div className="upi-result" role="status" aria-live="polite">
									<div className="upi-heading-icon upi-warning-icon"><CircleAlert size={25} /></div>
									<h2>Payment not confirmed</h2>
										<p>Your report has been recorded as {paymentStatus?.status || 'not confirmed'}. A user report is not provider-verified.</p>
										{error && <p className="upi-error" role="alert">{error}</p>}
										<button className="upi-primary-button" type="button" onClick={resetPayment}>Done</button>
								</div>
							)}
						</div>
					</section>
				</div>
			</main>
		</div>
	)
}

export default UPIPay
